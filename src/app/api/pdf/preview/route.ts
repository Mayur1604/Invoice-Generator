import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { invoicePayloadSchema } from "@/lib/validation";
import { calculateInvoiceTotals } from "@/lib/calculations";
import { getCurrencyMeta } from "@/lib/currency";
import { generateInvoicePdf } from "@/lib/pdf/generateInvoicePdf";
import type { InvoiceData, PageSize } from "@/types/invoice";

export async function POST(req: Request) {
  try {
    const user = await getSessionUser();
    const body = await req.json();
    const parsed = invoicePayloadSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid invoice data for PDF",
        },
        { status: 400 }
      );
    }

    const settings = await prisma.appSettings.findUnique({
      where: { userId: user.id },
    });
    const pageSize = (settings?.pageSize || "A4") as PageSize;

    const data = parsed.data;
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

    const dto: InvoiceData = {
      ...data,
      calculated: calc,
    };

    const pdfBytes = await generateInvoicePdf(dto, pageSize);
    const safeFilename = data.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, "_");

    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeFilename}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("POST /api/pdf/preview error:", err);
    return NextResponse.json(
      { error: "Failed to generate PDF" },
      { status: 500 }
    );
  }
}
