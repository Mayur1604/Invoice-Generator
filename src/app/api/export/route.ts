import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { mapPrismaInvoiceToDto } from "@/lib/invoice-mapper";

function escapeCsv(val: string | number): string {
  const s = String(val ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(req: Request) {
  try {
    const user = await getSessionUser();
    const { searchParams } = new URL(req.url);
    const format = (searchParams.get("format") || "csv").toLowerCase();

    const invoices = await prisma.invoice.findMany({
      where: { userId: user.id },
      include: { items: true },
      orderBy: { createdAt: "desc" },
    });

    const mapped = invoices.map(mapPrismaInvoiceToDto);

    if (format === "json") {
      return new NextResponse(JSON.stringify({ invoices: mapped }, null, 2), {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Content-Disposition": 'attachment; filename="invoices-export.json"',
        },
      });
    }

    const headers = [
      "Invoice Number",
      "Status",
      "Issue Date",
      "Due Date",
      "Client Name",
      "Client Company",
      "Currency",
      "Subtotal",
      "Tax Total",
      "Total",
      "Amount Paid",
      "Balance Due",
    ];
    const rows = mapped.map((inv) => [
      inv.invoiceNumber,
      inv.status,
      inv.issueDate,
      inv.dueDate,
      inv.clientSnapshot.name,
      inv.clientSnapshot.company,
      inv.currency,
      inv.calculated?.subtotal ?? 0,
      inv.calculated?.taxTotal ?? 0,
      inv.calculated?.total ?? 0,
      inv.calculated?.amountPaid ?? 0,
      inv.calculated?.balanceDue ?? 0,
    ]);

    const csv = [headers, ...rows]
      .map((r) => r.map(escapeCsv).join(","))
      .join("\n");

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="invoices-export.csv"',
      },
    });
  } catch (err) {
    console.error("GET /api/export error:", err);
    return NextResponse.json(
      { error: "Failed to export invoices" },
      { status: 500 }
    );
  }
}
