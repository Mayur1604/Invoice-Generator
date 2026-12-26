import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { mapPrismaInvoiceToDto } from "@/lib/invoice-mapper";
import type { CurrencyCode, DashboardMetrics } from "@/types/invoice";

export async function GET() {
  try {
    const user = await getSessionUser();

    const [invoices, activities, profile] = await Promise.all([
      prisma.invoice.findMany({
        where: { userId: user.id },
        include: { items: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.activityLog.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      prisma.businessProfile.findUnique({
        where: { userId: user.id },
      }),
    ]);

    const mapped = invoices.map(mapPrismaInvoiceToDto);
    const primaryCurrency = (profile?.defaultCurrency || "USD") as CurrencyCode;

    let paidInvoices = 0;
    let pendingInvoices = 0;
    let overdueInvoices = 0;
    let draftInvoices = 0;
    let totalRevenue = 0;
    let outstandingAmount = 0;

    for (const inv of mapped) {
      if (inv.status === "PAID") {
        paidInvoices++;
      } else if (inv.status === "OVERDUE") {
        overdueInvoices++;
      } else if (inv.status === "SENT" || inv.status === "PARTIAL") {
        pendingInvoices++;
      } else if (inv.status === "DRAFT") {
        draftInvoices++;
      }

      const calc = inv.calculated;
      if (calc) {
        if (inv.status === "PAID") {
          totalRevenue += calc.total;
        } else if (inv.status !== "DRAFT") {
          totalRevenue += calc.amountPaid;
          outstandingAmount += calc.balanceDue;
        }
      }
    }

    const metrics: DashboardMetrics = {
      totalInvoices: mapped.length,
      paidInvoices,
      pendingInvoices,
      overdueInvoices,
      draftInvoices,
      totalRevenue: Math.round(totalRevenue * 100) / 100,
      outstandingAmount: Math.round(outstandingAmount * 100) / 100,
      primaryCurrency,
    };

    return NextResponse.json({
      metrics,
      recentInvoices: mapped.slice(0, 6),
      recentActivities: activities.map((a) => ({
        id: a.id,
        invoiceId: a.invoiceId,
        action: a.action,
        description: a.description,
        createdAt: a.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    console.error("GET /api/dashboard error:", err);
    return NextResponse.json(
      { error: "Failed to load dashboard data" },
      { status: 500 }
    );
  }
}
