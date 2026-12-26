"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  FileDown,
  FileText,
  Plus,
  Search,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { useAppTheme } from "@/components/ThemeProvider";
import { formatCurrency } from "@/lib/currency";
import type { InvoiceData } from "@/types/invoice";

const STATUS_TABS = ["ALL", "DRAFT", "SENT", "PARTIAL", "PAID", "OVERDUE"] as const;

export default function InvoicesPage() {
  const router = useRouter();
  const { notify } = useAppTheme();

  const [invoices, setInvoices] = useState<InvoiceData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [deleteTarget, setDeleteTarget] = useState<InvoiceData | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [paymentTarget, setPaymentTarget] = useState<InvoiceData | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("Bank Transfer");
  const [paymentRef, setPaymentRef] = useState("");
  const [recordingPayment, setRecordingPayment] = useState(false);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) params.set("q", search);
      if (statusFilter !== "ALL") params.set("status", statusFilter);
      if (fromDate) params.set("from", fromDate);
      if (toDate) params.set("to", toDate);
      params.set("sortBy", sortBy);
      params.set("sortDir", sortDir);

      const res = await fetch(`/api/invoices?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load invoices");
      const data = await res.json();
      setInvoices(data.invoices || []);
    } catch {
      notify("Failed to load invoices", "error");
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, fromDate, toDate, sortBy, sortDir, notify]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadInvoices();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadInvoices]);

  const handleDuplicate = async (id: string) => {
    try {
      const res = await fetch(`/api/invoices/${id}/duplicate`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Failed to duplicate", "error");
        return;
      }
      notify(`Duplicated as ${data.invoice.invoiceNumber}`, "success");
      loadInvoices();
    } catch {
      notify("Network error", "error");
    }
  };

  const handleStatusChange = async (id: string, status: "SENT" | "PAID") => {
    try {
      const res = await fetch(`/api/invoices/${id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        notify("Failed to update status", "error");
        return;
      }
      notify(`Invoice marked as ${status}`, "success");
      loadInvoices();
    } catch {
      notify("Network error", "error");
    }
  };

  const openPaymentModal = (inv: InvoiceData) => {
    setPaymentTarget(inv);
    setPaymentAmount(String(inv.calculated?.balanceDue ?? 0));
    setPaymentMethod("Bank Transfer");
    setPaymentRef("");
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentTarget?.id) return;
    const amt = parseFloat(paymentAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      notify("Enter a valid payment amount greater than 0", "error");
      return;
    }
    setRecordingPayment(true);
    try {
      const res = await fetch(`/api/invoices/${paymentTarget.id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: amt,
          method: paymentMethod,
          reference: paymentRef,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Failed to record payment", "error");
        return;
      }
      notify(`Payment recorded on ${paymentTarget.invoiceNumber}`, "success");
      setPaymentTarget(null);
      loadInvoices();
    } catch {
      notify("Network error", "error");
    } finally {
      setRecordingPayment(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget?.id) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/invoices/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        notify("Failed to delete invoice", "error");
        return;
      }
      notify(`Deleted ${deleteTarget.invoiceNumber}`, "success");
      setDeleteTarget(null);
      loadInvoices();
    } catch {
      notify("Network error", "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell>
      <div className="p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="font-heading text-2xl font-bold tracking-tight">
              Invoices
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Manage drafts, track sent & overdue invoices, and download PDFs.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <a
              href="/api/export?format=csv"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors duration-150"
            >
              <FileDown className="w-3.5 h-3.5" />
              Export CSV
            </a>
            <Link
              href="/invoices/new"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium transition-colors duration-150"
            >
              <Plus className="w-4 h-4" />
              New Invoice
            </Link>
          </div>
        </div>

        {/* Filters */}
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {STATUS_TABS.map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors duration-150 ${
                  statusFilter === st
                    ? "bg-[#2563EB] text-white"
                    : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                }`}
              >
                {st === "ALL" ? "All" : st.charAt(0) + st.slice(1).toLowerCase()}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search invoice # or client..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>
            <input
              type="date"
              aria-label="From date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <input
              type="date"
              aria-label="To date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
            />
            <div className="flex gap-2">
              <select
                aria-label="Sort by"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="flex-1 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              >
                <option value="createdAt">Created Date</option>
                <option value="issueDate">Issue Date</option>
                <option value="dueDate">Due Date</option>
                <option value="invoiceNumber">Invoice #</option>
                <option value="total">Total Amount</option>
              </select>
              <button
                type="button"
                onClick={() =>
                  setSortDir((d) => (d === "asc" ? "desc" : "asc"))
                }
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium"
              >
                {sortDir === "asc" ? "Asc" : "Desc"}
              </button>
            </div>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
            {[...Array(5)].map((_, i) => (
              <div
                key={i}
                className="h-12 rounded bg-slate-100 dark:bg-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : invoices.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No matching invoices"
            description="Try adjusting your search or status filter, or create a new invoice."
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
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="py-3 px-5 font-medium">Invoice #</th>
                    <th className="py-3 px-4 font-medium">Client</th>
                    <th className="py-3 px-4 font-medium">Issue / Due</th>
                    <th className="py-3 px-4 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Total</th>
                    <th className="py-3 px-5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {invoices.map((inv) => (
                    <tr
                      key={inv.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors duration-150"
                    >
                      <td className="py-3.5 px-5 font-mono-num font-semibold">
                        <button
                          type="button"
                          onClick={() => router.push(`/invoices/${inv.id}`)}
                          className="text-[#2563EB] hover:underline"
                        >
                          {inv.invoiceNumber}
                        </button>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium">
                          {inv.clientSnapshot.company ||
                            inv.clientSnapshot.name}
                        </div>
                        {inv.clientSnapshot.company && (
                          <div className="text-xs text-slate-500">
                            {inv.clientSnapshot.name}
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-mono-num text-slate-500">
                        <div>{inv.issueDate}</div>
                        <div>Due {inv.dueDate}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={inv.status} />
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num font-semibold">
                        <div>
                          {formatCurrency(
                            inv.calculated?.total ?? 0,
                            inv.currency
                          )}
                        </div>
                        {(inv.calculated?.balanceDue ?? 0) > 0 &&
                          inv.status !== "PAID" && (
                            <div className="text-[11px] font-normal text-slate-500">
                              Due{" "}
                              {formatCurrency(
                                inv.calculated?.balanceDue ?? 0,
                                inv.currency
                              )}
                            </div>
                          )}
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center justify-end gap-1">
                          {inv.status === "DRAFT" && inv.id && (
                            <button
                              type="button"
                              title="Mark as Sent"
                              onClick={() => handleStatusChange(inv.id!, "SENT")}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-[#2563EB] hover:bg-blue-50 dark:hover:bg-blue-950/50"
                            >
                              <Send className="w-4 h-4" />
                            </button>
                          )}
                          {inv.status !== "PAID" && inv.id && (
                            <>
                              <button
                                type="button"
                                title="Record Payment"
                                onClick={() => openPaymentModal(inv)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-[#2563EB] hover:bg-blue-50 dark:hover:bg-blue-950/50"
                              >
                                <CreditCard className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                title="Mark as Paid"
                                onClick={() => handleStatusChange(inv.id!, "PAID")}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
                              >
                                <CheckCircle2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          {inv.id && (
                            <a
                              href={`/api/invoices/${inv.id}/pdf`}
                              title="Download PDF"
                              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Download className="w-4 h-4" />
                            </a>
                          )}
                          {inv.id && (
                            <button
                              type="button"
                              title="Duplicate"
                              onClick={() => handleDuplicate(inv.id!)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              <Copy className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            title="Delete"
                            onClick={() => setDeleteTarget(inv)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {paymentTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
        >
          <div className="animate-fade-in w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-heading text-base font-semibold">
                  Record Payment — {paymentTarget.invoiceNumber}
                </h2>
                <p className="text-xs text-slate-500">
                  Balance due:{" "}
                  {formatCurrency(
                    paymentTarget.calculated?.balanceDue ?? 0,
                    paymentTarget.currency
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPaymentTarget(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleRecordPayment} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Amount ({paymentTarget.currency})
                </label>
                <input
                  type="number"
                  min={0.01}
                  step="any"
                  required
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Method
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                >
                  <option value="Bank Transfer">Bank Transfer</option>
                  <option value="Credit Card">Credit Card</option>
                  <option value="UPI">UPI</option>
                  <option value="Cash">Cash</option>
                  <option value="Check">Check</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                  Reference / Transaction ID
                </label>
                <input
                  type="text"
                  placeholder="Optional"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentTarget(null)}
                  className="btn-press px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={recordingPayment}
                  className="btn-press px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium disabled:opacity-50"
                >
                  {recordingPayment ? "Saving..." : "Record Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Invoice"
        description={`Are you sure you want to permanently delete ${deleteTarget?.invoiceNumber}? This action cannot be undone.`}
        confirmLabel="Delete Invoice"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
