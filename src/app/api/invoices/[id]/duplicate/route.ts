import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { mapPrismaInvoiceToDto } from "@/lib/invoice-mapper";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    const { id } = await context.params;

    const source = await prisma.invoice.findFirst({
      where: { id, userId: user.id },
      include: { items: true },
    });

    if (!source) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    const profile = await prisma.businessProfile.findUnique({
      where: { userId: user.id },
    });

    const prefix = profile?.invoicePrefix || "INV-";
    const nextNum = profile?.nextInvoiceNumber || 1001;
    let candidateNumber = `${prefix}${nextNum}`;

    const collision = await prisma.invoice.findFirst({
      where: { userId: user.id, invoiceNumber: candidateNumber },
    });
    if (collision) {
      candidateNumber = `${source.invoiceNumber}-COPY-${Date.now().toString().slice(-4)}`;
    }

    const today = new Date();
    const due = new Date(today);
    due.setDate(due.getDate() + 30);

    const duplicated = await prisma.$transaction(async (tx) => {
      const inv = await tx.invoice.create({
        data: {
          userId: user.id,
          clientId: source.clientId,
          invoiceNumber: candidateNumber,
          status: "DRAFT",
          issueDate: today,
          dueDate: due,
          paymentTerms: source.paymentTerms,
          currency: source.currency,
          poNumber: source.poNumber,
          referenceNumber: source.referenceNumber,
          templateId: source.templateId,
          accentColor: source.accentColor,
          businessSnapshot: source.businessSnapshot,
          clientSnapshot: source.clientSnapshot,
          gstMode: source.gstMode,
          overallDiscountType: source.overallDiscountType,
          overallDiscountValue: source.overallDiscountValue,
          shippingAmount: source.shippingAmount,
          subtotal: source.subtotal,
          itemDiscountTotal: source.itemDiscountTotal,
          overallDiscountAmount: source.overallDiscountAmount,
          taxTotal: source.taxTotal,
          cgstTotal: source.cgstTotal,
          sgstTotal: source.sgstTotal,
          igstTotal: source.igstTotal,
          total: source.total,
          amountPaid: 0,
          balanceDue: source.total,
          notes: source.notes,
          terms: source.terms,
          paymentInstructions: source.paymentInstructions,
          footerText: source.footerText,
          items: {
            create: source.items.map((it) => ({
              sortOrder: it.sortOrder,
              name: it.name,
              description: it.description,
              quantity: it.quantity,
              unitPrice: it.unitPrice,
              discountPercent: it.discountPercent,
              taxRate: it.taxRate,
              lineSubtotal: it.lineSubtotal,
              lineDiscount: it.lineDiscount,
              lineTax: it.lineTax,
              lineTotal: it.lineTotal,
            })),
          },
        },
        include: { items: true },
      });

      if (profile && !collision) {
        await tx.businessProfile.update({
          where: { userId: user.id },
          data: { nextInvoiceNumber: nextNum + 1 },
        });
      }

      await tx.activityLog.create({
        data: {
          userId: user.id,
          invoiceId: inv.id,
          action: "INVOICE_DUPLICATED",
          description: `Duplicated ${source.invoiceNumber} to ${inv.invoiceNumber}`,
        },
      });

      return inv;
    });

    return NextResponse.json(
      { invoice: mapPrismaInvoiceToDto(duplicated) },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/invoices/[id]/duplicate error:", err);
    return NextResponse.json(
      { error: "Failed to duplicate invoice" },
      { status: 500 }
    );
  }
}
