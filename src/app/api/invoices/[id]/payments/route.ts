import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { paymentSchema } from "@/lib/validation";
import { roundMoney, resolveInvoiceStatus } from "@/lib/calculations";
import { mapPrismaInvoiceToDto } from "@/lib/invoice-mapper";
import type { InvoiceStatus } from "@/types/invoice";

export async function POST(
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
    const parsed = paymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payment payload" },
        { status: 400 }
      );
    }

    const paidAtDate = parsed.data.paidAt
      ? new Date(`${parsed.data.paidAt}T00:00:00.000Z`)
      : new Date();
    const newAmountPaid = roundMoney(
      existing.amountPaid + parsed.data.amount,
      2
    );
    const newBalanceDue = roundMoney(
      Math.max(0, existing.total - newAmountPaid),
      2
    );
    const nextStatus = resolveInvoiceStatus(
      existing.status as InvoiceStatus,
      existing.dueDate,
      newBalanceDue,
      newAmountPaid,
      existing.total
    );

    const updated = await prisma.$transaction(async (tx) => {
      await tx.payment.create({
        data: {
          invoiceId: existing.id,
          userId: user.id,
          amount: roundMoney(parsed.data.amount, 2),
          method: parsed.data.method,
          reference: parsed.data.reference,
          paidAt: Number.isNaN(paidAtDate.getTime()) ? new Date() : paidAtDate,
          notes: parsed.data.notes,
        },
      });

      const inv = await tx.invoice.update({
        where: { id: existing.id },
        data: {
          amountPaid: newAmountPaid,
          balanceDue: newBalanceDue,
          status: nextStatus,
          sentAt: existing.sentAt ?? new Date(),
          paidAt: nextStatus === "PAID" ? new Date() : existing.paidAt,
        },
        include: { items: true },
      });

      await tx.activityLog.create({
        data: {
          userId: user.id,
          invoiceId: inv.id,
          action: nextStatus === "PAID" ? "INVOICE_PAID" : "PAYMENT_RECORDED",
          description: `Recorded payment of ${parsed.data.amount} on ${inv.invoiceNumber} (${nextStatus})`,
        },
      });

      return inv;
    });

    return NextResponse.json(
      { invoice: mapPrismaInvoiceToDto(updated) },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/invoices/[id]/payments error:", err);
    return NextResponse.json(
      { error: "Failed to record payment" },
      { status: 500 }
    );
  }
}
