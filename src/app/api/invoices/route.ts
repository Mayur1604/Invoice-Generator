import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { invoicePayloadSchema } from "@/lib/validation";
import { calculateInvoiceTotals, resolveInvoiceStatus } from "@/lib/calculations";
import { getCurrencyMeta } from "@/lib/currency";
import { mapPrismaInvoiceToDto } from "@/lib/invoice-mapper";

export async function GET(req: Request) {
  try {
    const user = await getSessionUser();
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim().toLowerCase();
    const statusFilter = (searchParams.get("status") || "ALL").toUpperCase();
    const fromDate = searchParams.get("from") || "";
    const toDate = searchParams.get("to") || "";
    const sortBy = searchParams.get("sortBy") || "createdAt";
    const sortDir = searchParams.get("sortDir") === "asc" ? "asc" : "desc";

    const rawInvoices = await prisma.invoice.findMany({
      where: { userId: user.id },
      include: { items: true },
      orderBy: { createdAt: "desc" },
    });

    let mapped = rawInvoices.map(mapPrismaInvoiceToDto);

    if (statusFilter !== "ALL") {
      mapped = mapped.filter((inv) => inv.status === statusFilter);
    }

    if (fromDate) {
      mapped = mapped.filter((inv) => inv.issueDate >= fromDate);
    }
    if (toDate) {
      mapped = mapped.filter((inv) => inv.issueDate <= toDate);
    }

    if (q) {
      mapped = mapped.filter(
        (inv) =>
          inv.invoiceNumber.toLowerCase().includes(q) ||
          inv.clientSnapshot.name.toLowerCase().includes(q) ||
          inv.clientSnapshot.company.toLowerCase().includes(q) ||
          inv.clientSnapshot.email.toLowerCase().includes(q)
      );
    }

    mapped.sort((a, b) => {
      let cmp = 0;
      if (sortBy === "invoiceNumber") {
        cmp = a.invoiceNumber.localeCompare(b.invoiceNumber);
      } else if (sortBy === "dueDate") {
        cmp = a.dueDate.localeCompare(b.dueDate);
      } else if (sortBy === "issueDate") {
        cmp = a.issueDate.localeCompare(b.issueDate);
      } else if (sortBy === "total") {
        cmp = (a.calculated?.total ?? 0) - (b.calculated?.total ?? 0);
      } else {
        cmp = (a.createdAt || "").localeCompare(b.createdAt || "");
      }
      return sortDir === "asc" ? cmp : -cmp;
    });

    return NextResponse.json({ invoices: mapped });
  } catch (err) {
    console.error("GET /api/invoices error:", err);
    return NextResponse.json(
      { error: "Failed to fetch invoices" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    const body = await req.json();
    const parsed = invoicePayloadSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid invoice payload",
          issues: parsed.error.issues,
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const duplicateCheck = await prisma.invoice.findFirst({
      where: { userId: user.id, invoiceNumber: data.invoiceNumber },
    });
    if (duplicateCheck) {
      return NextResponse.json(
        { error: `Invoice number "${data.invoiceNumber}" already exists` },
        { status: 409 }
      );
    }

    // Verify client belongs to user if clientId is provided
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

    // Always recalculate totals server-side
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

    const created = await prisma.$transaction(async (tx) => {
      const inv = await tx.invoice.create({
        data: {
          userId: user.id,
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
          sentAt: effectiveStatus === "SENT" ? new Date() : null,
          paidAt: effectiveStatus === "PAID" ? new Date() : null,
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

      // Increment nextInvoiceNumber in BusinessProfile if numeric suffix matches
      const profile = await tx.businessProfile.findUnique({
        where: { userId: user.id },
      });
      if (profile) {
        await tx.businessProfile.update({
          where: { userId: user.id },
          data: { nextInvoiceNumber: profile.nextInvoiceNumber + 1 },
        });
      }

      await tx.activityLog.create({
        data: {
          userId: user.id,
          invoiceId: inv.id,
          action: "INVOICE_CREATED",
          description: `Created ${inv.invoiceNumber} for ${data.clientSnapshot.company || data.clientSnapshot.name}`,
        },
      });

      return inv;
    });

    return NextResponse.json(
      { invoice: mapPrismaInvoiceToDto(created) },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/invoices error:", err);
    return NextResponse.json(
      { error: "Failed to create invoice" },
      { status: 500 }
    );
  }
}
