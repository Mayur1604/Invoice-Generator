import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { mapPrismaInvoiceToDto } from "@/lib/invoice-mapper";
import { generateInvoicePdf } from "@/lib/pdf/generateInvoicePdf";
import type { PageSize } from "@/types/invoice";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    const { id } = await context.params;

    const [invoice, settings] = await Promise.all([
      prisma.invoice.findFirst({
        where: { id, userId: user.id },
        include: { items: true },
      }),
      prisma.appSettings.findUnique({ where: { userId: user.id } }),
    ]);

    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    const dto = mapPrismaInvoiceToDto(invoice);
    const pageSize = (settings?.pageSize || "A4") as PageSize;
    const pdfBytes = await generateInvoicePdf(dto, pageSize);

    const safeFilename = dto.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, "_");
    return new NextResponse(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeFilename}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("GET /api/invoices/[id]/pdf error:", err);
    return NextResponse.json(
      { error: "Failed to generate PDF" },
      { status: 500 }
    );
  }
}
