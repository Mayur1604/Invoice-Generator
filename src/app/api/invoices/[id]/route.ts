import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { invoicePayloadSchema } from "@/lib/validation";
import { calculateInvoiceTotals, resolveInvoiceStatus } from "@/lib/calculations";
import { getCurrencyMeta } from "@/lib/currency";
import { mapPrismaInvoiceToDto } from "@/lib/invoice-mapper";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    const { id } = await context.params;

    const invoice = await prisma.invoice.findFirst({
      where: { id, userId: user.id },
      include: { items: true },
    });

    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    return NextResponse.json({ invoice: mapPrismaInvoiceToDto(invoice) });
  } catch (err) {
    console.error("GET /api/invoices/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to load invoice" },
      { status: 500 }
    );
  }
}

export async function PUT(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    const { id } = await context.params;

    const existing = await prisma.invoice.findFirst({
      where: { id, userId: user.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    const body = await req.json();
    const parsed = invoicePayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid invoice data",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    if (data.invoiceNumber !== existing.invoiceNumber) {
      const collision = await prisma.invoice.findFirst({
        where: {
          userId: user.id,
          invoiceNumber: data.invoiceNumber,
          NOT: { id },
        },
      });
      if (collision) {
        return NextResponse.json(
          { error: `Invoice number "${data.invoiceNumber}" is already in use` },
          { status: 409 }
        );
      }
    }

    let validClientId: string | null = null;
    if (data.clientId) {
      const client = await prisma.client.findFirst({
        where: { id: data.clientId, userId: user.id },
      });
      if (!client) {
        return NextResponse.json(
          { error: "Referenced client not found" },
          { status: 404 }
        );
      }
      validClientId = client.id;
    }

    const currencyMeta = getCurrencyMeta(data.currency);
    const calc = calculateInvoiceTotals({
      items: data.items,
      overallDiscountType: data.overallDiscountType,
      overallDiscountValue: data.overallDiscountValue,
      shippingAmount: data.shippingAmount,
      amountPaid: data.amountPaid,
      gstMode: data.gstMode,
      decimals: currencyMeta.decimals,
    });

    const effectiveStatus = resolveInvoiceStatus(
      data.status,
      data.dueDate,
      calc.balanceDue,
      calc.amountPaid,
      calc.total
    );

    const updated = await prisma.$transaction(async (tx) => {
      await tx.invoiceItem.deleteMany({ where: { invoiceId: id } });

      const inv = await tx.invoice.update({
        where: { id },
        data: {
          clientId: validClientId,
          invoiceNumber: data.invoiceNumber,
          status: effectiveStatus,
          issueDate: new Date(`${data.issueDate}T00:00:00.000Z`),
          dueDate: new Date(`${data.dueDate}T00:00:00.000Z`),
          paymentTerms: data.paymentTerms,
          currency: data.currency,
          poNumber: data.poNumber,
          referenceNumber: data.referenceNumber,
          templateId: data.templateId,
          accentColor: data.accentColor,
          businessSnapshot: JSON.stringify(data.businessSnapshot),
          clientSnapshot: JSON.stringify(data.clientSnapshot),
          gstMode: data.gstMode,
          overallDiscountType: data.overallDiscountType,
          overallDiscountValue: data.overallDiscountValue,
          shippingAmount: data.shippingAmount,
          subtotal: calc.subtotal,
          itemDiscountTotal: calc.itemDiscountTotal,
          overallDiscountAmount: calc.overallDiscountAmount,
          taxTotal: calc.taxTotal,
          cgstTotal: calc.cgstTotal,
          sgstTotal: calc.sgstTotal,
          igstTotal: calc.igstTotal,
          total: calc.total,
          amountPaid: calc.amountPaid,
          balanceDue: calc.balanceDue,
          notes: data.notes,
          terms: data.terms,
          paymentInstructions: data.paymentInstructions,
          footerText: data.footerText,
          sentAt:
            effectiveStatus === "SENT" && !existing.sentAt
              ? new Date()
              : existing.sentAt,
          paidAt:
            effectiveStatus === "PAID" && !existing.paidAt
              ? new Date()
              : effectiveStatus !== "PAID"
              ? null
              : existing.paidAt,
          items: {
            create: calc.items.map((it, idx) => ({
              sortOrder: idx,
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

      await tx.activityLog.create({
        data: {
          userId: user.id,
          invoiceId: inv.id,
          action: "INVOICE_UPDATED",
          description: `Updated ${inv.invoiceNumber}`,
        },
      });

      return inv;
    });

    return NextResponse.json({ invoice: mapPrismaInvoiceToDto(updated) });
  } catch (err) {
    console.error("PUT /api/invoices/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to update invoice" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    const { id } = await context.params;

    const existing = await prisma.invoice.findFirst({
      where: { id, userId: user.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.activityLog.create({
        data: {
          userId: user.id,
          invoiceId: null,
          action: "INVOICE_DELETED",
          description: `Deleted ${existing.invoiceNumber}`,
        },
      });
      await tx.invoice.delete({ where: { id } });
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("DELETE /api/invoices/[id] error:", err);
    return NextResponse.json(
      { error: "Failed to delete invoice" },
      { status: 500 }
    );
  }
}
