"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  DollarSign,
  FileText,
  Plus,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState } from "@/components/EmptyState";
import { formatCurrency } from "@/lib/currency";
import type {
  ActivityRecord,
  DashboardMetrics,
  InvoiceData,
} from "@/types/invoice";

export default function DashboardPage() {
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [recentInvoices, setRecentInvoices] = useState<InvoiceData[]>([]);
  const [activities, setActivities] = useState<ActivityRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/dashboard")
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load dashboard");
        return res.json();
      })
      .then((data) => {
        setMetrics(data.metrics);
        setRecentInvoices(data.recentInvoices || []);
        setActivities(data.recentActivities || []);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const primaryCurrency = metrics?.primaryCurrency || "USD";

  return (
    <AppShell>
      <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Dashboard
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Overview of your invoicing performance, revenue, and pending balances.
            </p>
          </div>
          <Link
            href="/invoices/new"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium transition-colors duration-150 shrink-0"
          >
            <Plus className="w-4 h-4" />
            Create Invoice
          </Link>
        </div>

        {error && (
          <div className="p-4 rounded-xl border border-red-200 bg-red-50 text-red-700 text-sm">
            {error}
          </div>
        )}

        {/* KPI Grid */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[...Array(6)].map((_, idx) => (
              <div
                key={idx}
                className="h-28 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse"
              />
            ))}
          </div>
        ) : metrics ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <KpiCard
              label="Total Revenue"
              value={formatCurrency(metrics.totalRevenue, primaryCurrency)}
              icon={DollarSign}
              tone="emerald"
              sub="Collected across paid & partial invoices"
            />
            <KpiCard
              label="Outstanding Amount"
              value={formatCurrency(metrics.outstandingAmount, primaryCurrency)}
              icon={Clock}
              tone="amber"
              sub="Awaiting client payment"
            />
            <KpiCard
              label="Total Invoices"
              value={String(metrics.totalInvoices)}
              icon={FileText}
              tone="blue"
              sub={`${metrics.draftInvoices} draft${metrics.draftInvoices === 1 ? "" : "s"}`}
            />
            <KpiCard
              label="Paid Invoices"
              value={String(metrics.paidInvoices)}
              icon={CheckCircle2}
              tone="emerald"
              sub="Settled in full"
            />
            <KpiCard
              label="Pending Invoices"
              value={String(metrics.pendingInvoices)}
              icon={Clock}
              tone="blue"
              sub="Sent or partially paid"
            />
            <KpiCard
              label="Overdue Invoices"
              value={String(metrics.overdueInvoices)}
              icon={AlertCircle}
              tone="red"
              sub="Past due date"
            />
          </div>
        ) : null}

        {/* Recent Invoices & Activity Feed */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Recent Invoices */}
          <div className="xl:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-heading text-base font-semibold">
                Recent Invoices
              </h2>
              <Link
                href="/invoices"
                className="text-xs font-medium text-[#2563EB] hover:underline inline-flex items-center gap-1"
              >
                View all
                <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {loading ? (
              <div className="p-6 space-y-3">
                {[...Array(4)].map((_, i) => (
                  <div
                    key={i}
                    className="h-10 rounded bg-slate-100 dark:bg-slate-800 animate-pulse"
                  />
                ))}
              </div>
            ) : recentInvoices.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={FileText}
                  title="No invoices yet"
                  description="Create your first invoice to start tracking revenue and client payments."
                  action={
                    <Link
                      href="/invoices/new"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-medium"
                    >
                      <Plus className="w-4 h-4" />
                      Create Invoice
                    </Link>
                  }
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-3 px-5 font-medium">Invoice</th>
                      <th className="py-3 px-4 font-medium">Client</th>
                      <th className="py-3 px-4 font-medium">Due Date</th>
                      <th className="py-3 px-4 font-medium">Status</th>
                      <th className="py-3 px-5 font-medium text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {recentInvoices.map((inv) => (
                      <tr
                        key={inv.id}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors duration-150"
                      >
                        <td className="py-3.5 px-5 font-mono-num font-medium">
                          <Link
                            href={`/invoices/${inv.id}`}
                            className="text-[#2563EB] hover:underline"
                          >
                            {inv.invoiceNumber}
                          </Link>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-slate-900 dark:text-slate-100">
                            {inv.clientSnapshot.company ||
                              inv.clientSnapshot.name}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono-num text-xs text-slate-500 dark:text-slate-400">
                          {inv.dueDate}
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={inv.status} />
                        </td>
                        <td className="py-3.5 px-5 text-right font-mono-num font-semibold">
                          {formatCurrency(
                            inv.calculated?.total ?? 0,
                            inv.currency
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Recent Activity */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <Activity className="w-4 h-4 text-slate-400" />
              <h2 className="font-heading text-base font-semibold">
                Recent Activity
              </h2>
            </div>
            <div className="p-5">
              {loading ? (
                <div className="space-y-3">
                  {[...Array(5)].map((_, i) => (
                    <div
                      key={i}
                      className="h-8 rounded bg-slate-100 dark:bg-slate-800 animate-pulse"
                    />
                  ))}
                </div>
              ) : activities.length === 0 ? (
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  No recent activity recorded yet.
                </p>
              ) : (
                <ul className="space-y-4">
                  {activities.map((act) => (
                    <li key={act.id} className="flex items-start gap-3">
                      <span className="w-2 h-2 rounded-full bg-[#2563EB] mt-1.5 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm text-slate-800 dark:text-slate-200 leading-snug">
                          {act.description}
                        </p>
                        <p className="text-xs text-slate-400 mt-0.5 font-mono-num">
                          {new Date(act.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

function KpiCard({
  label,
  value,
  sub,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: "blue" | "emerald" | "amber" | "red";
}) {
  const toneClasses = {
    blue: "bg-blue-50 text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-400",
    emerald:
      "bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400",
    amber:
      "bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400",
    red: "bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400",
  }[tone];

  return (
    <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-start justify-between gap-4">
      <div>
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          {label}
        </p>
        <p className="mt-2 font-heading text-2xl font-bold tracking-tight font-mono-num text-slate-900 dark:text-white">
          {value}
        </p>
        <p className="mt-1 text-xs text-slate-400">{sub}</p>
      </div>
      <div className={`p-2.5 rounded-lg shrink-0 ${toneClasses}`}>
        <Icon className="w-5 h-5" />
      </div>
    </div>
  );
}
