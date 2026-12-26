import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { mapPrismaInvoiceToDto } from "@/lib/invoice-mapper";

const statusUpdateSchema = z.object({
  status: z.enum(["DRAFT", "SENT", "PAID"]),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    const { id } = await context.params;

    const existing = await prisma.invoice.findFirst({
      where: { id, userId: user.id },
      include: { items: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    const body = await req.json();
    const parsed = statusUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid status value" },
        { status: 400 }
      );
    }

    const targetStatus = parsed.data.status;
    const updated = await prisma.$transaction(async (tx) => {
      let amountPaid = existing.amountPaid;
      let balanceDue = existing.balanceDue;
      let sentAt = existing.sentAt;
      let paidAt = existing.paidAt;

      if (targetStatus === "PAID") {
        amountPaid = existing.total;
        balanceDue = 0;
        paidAt = new Date();
        if (!sentAt) sentAt = new Date();
      } else if (targetStatus === "SENT") {
        if (!sentAt) sentAt = new Date();
        if (existing.status === "PAID") {
          amountPaid = 0;
          balanceDue = existing.total;
          paidAt = null;
        }
      } else if (targetStatus === "DRAFT") {
        amountPaid = 0;
        balanceDue = existing.total;
        paidAt = null;
      }

      const inv = await tx.invoice.update({
        where: { id },
        data: {
          status: targetStatus,
          amountPaid,
          balanceDue,
          sentAt,
          paidAt,
        },
        include: { items: true },
      });

      await tx.activityLog.create({
        data: {
          userId: user.id,
          invoiceId: inv.id,
          action: `INVOICE_${targetStatus}`,
          description: `Marked ${inv.invoiceNumber} as ${targetStatus}`,
        },
      });

      return inv;
    });

    return NextResponse.json({ invoice: mapPrismaInvoiceToDto(updated) });
  } catch (err) {
    console.error("PATCH /api/invoices/[id]/status error:", err);
    return NextResponse.json(
      { error: "Failed to update status" },
      { status: 500 }
    );
  }
}
