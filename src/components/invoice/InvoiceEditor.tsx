"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Download,
  Eye,
  FileEdit,
  Plus,
  Printer,
  Save,
  Send,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type {
  ClientRecord,
  CurrencyCode,
  GstMode,
  InvoiceData,
  InvoiceItemInput,
  InvoiceStatus,
  TemplateId,
} from "@/types/invoice";
import { calculateInvoiceTotals } from "@/lib/calculations";
import {
  SUPPORTED_CURRENCIES,
  formatCurrency,
  getCurrencyMeta,
} from "@/lib/currency";
import { TEMPLATE_IDS } from "@/lib/validation";
import { InvoicePreview } from "@/components/invoice/InvoicePreview";
import { useAppTheme } from "@/components/ThemeProvider";

interface InvoiceEditorProps {
  initialInvoice: InvoiceData;
  clients: ClientRecord[];
  mode: "create" | "edit";
}

const ACCENT_PRESETS = [
  "#2563EB",
  "#0F172A",
  "#059669",
  "#7C3AED",
  "#DC2626",
  "#D97706",
];

const PAYMENT_TERMS_DAYS: Record<string, number> = {
  "Due on Receipt": 0,
  "Net 7": 7,
  "Net 14": 14,
  "Net 15": 15,
  "Net 30": 30,
  "Net 45": 45,
  "Net 60": 60,
};

function addDaysToIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function InvoiceEditor({
  initialInvoice,
  clients,
  mode,
}: InvoiceEditorProps) {
  const router = useRouter();
  const { notify } = useAppTheme();

  const [invoice, setInvoice] = useState<InvoiceData>(initialInvoice);
  const [mobileTab, setMobileTab] = useState<"edit" | "preview">("edit");
  const [previewScale, setPreviewScale] = useState<number>(0.85);
  const [saving, setSaving] = useState(false);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const currencyMeta = getCurrencyMeta(invoice.currency);

  const calculated = useMemo(
    () =>
      calculateInvoiceTotals({
        items: invoice.items,
        overallDiscountType: invoice.overallDiscountType,
        overallDiscountValue: invoice.overallDiscountValue,
        shippingAmount: invoice.shippingAmount,
        amountPaid: invoice.amountPaid,
        gstMode: invoice.gstMode,
        decimals: currencyMeta.decimals,
      }),
    [
      invoice.items,
      invoice.overallDiscountType,
      invoice.overallDiscountValue,
      invoice.shippingAmount,
      invoice.amountPaid,
      invoice.gstMode,
      currencyMeta.decimals,
    ]
  );

  const previewInvoice: InvoiceData = useMemo(
    () => ({ ...invoice, calculated }),
    [invoice, calculated]
  );

  const updateField = <K extends keyof InvoiceData>(
    key: K,
    value: InvoiceData[K]
  ) => {
    setIsDirty(true);
    setValidationError(null);
    setInvoice((prev) => ({ ...prev, [key]: value }));
  };

  const handleTermsChange = (terms: string) => {
    setIsDirty(true);
    const days = PAYMENT_TERMS_DAYS[terms];
    setInvoice((prev) => ({
      ...prev,
      paymentTerms: terms,
      dueDate:
        typeof days === "number" ? addDaysToIso(prev.issueDate, days) : prev.dueDate,
    }));
  };

  const handleSelectClient = (clientId: string) => {
    if (!clientId) {
      updateField("clientId", null);
      return;
    }
    const found = clients.find((c) => c.id === clientId);
    if (!found) return;
    setIsDirty(true);
    setInvoice((prev) => ({
      ...prev,
      clientId: found.id,
      clientSnapshot: {
        name: found.name,
        company: found.company,
        email: found.email,
        phone: found.phone,
        billingAddress: found.billingAddress,
        taxId: found.taxId,
        stateCode: found.stateCode,
      },
    }));
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      notify("Logo must be a PNG, JPEG, or WebP image", "error");
      return;
    }
    if (file.size > 1_500_000) {
      notify("Logo must be smaller than 1.5 MB", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : null;
      setIsDirty(true);
      setInvoice((prev) => ({
        ...prev,
        businessSnapshot: { ...prev.businessSnapshot, logoDataUrl: result },
      }));
    };
    reader.readAsDataURL(file);
  };

  const updateItem = (index: number, patch: Partial<InvoiceItemInput>) => {
    setIsDirty(true);
    setInvoice((prev) => {
      const next = [...prev.items];
      next[index] = { ...next[index], ...patch };
      return { ...prev, items: next };
    });
  };

  const addItem = () => {
    setIsDirty(true);
    setInvoice((prev) => ({
      ...prev,
      items: [
        ...prev.items,
        {
          name: "",
          description: "",
          quantity: 1,
          unitPrice: 0,
          discountPercent: 0,
          taxRate: prev.items[prev.items.length - 1]?.taxRate ?? 0,
        },
      ],
    }));
  };

  const removeItem = (index: number) => {
    if (invoice.items.length <= 1) {
      notify("An invoice must have at least one line item", "error");
      return;
    }
    setIsDirty(true);
    setInvoice((prev) => ({
      ...prev,
      items: prev.items.filter((_, idx) => idx !== index),
    }));
  };

  const moveItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= invoice.items.length) return;
    setIsDirty(true);
    setInvoice((prev) => {
      const next = [...prev.items];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, items: next };
    });
  };

  const saveInvoice = useCallback(async (targetStatus?: InvoiceStatus) => {
    setValidationError(null);
    if (!invoice.invoiceNumber.trim()) {
      setValidationError("Invoice number is required.");
      return;
    }
    if (!invoice.businessSnapshot.name.trim()) {
      setValidationError("Business name is required.");
      return;
    }
    if (!invoice.clientSnapshot.name.trim()) {
      setValidationError("Client name is required.");
      return;
    }
    if (invoice.dueDate < invoice.issueDate) {
      setValidationError("Due date must be on or after the issue date.");
      return;
    }
    if (invoice.items.some((it) => !it.name.trim())) {
      setValidationError("Every line item must have an item name.");
      return;
    }

    setSaving(true);
    try {
      const payload: InvoiceData = {
        ...invoice,
        status: targetStatus ?? invoice.status,
      };
      const isEdit = mode === "edit" && invoice.id;
      const res = await fetch(
        isEdit ? `/api/invoices/${invoice.id}` : "/api/invoices",
        {
          method: isEdit ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setValidationError(data.error || "Failed to save invoice");
        notify(data.error || "Failed to save invoice", "error");
        return;
      }
      setInvoice(data.invoice);
      setIsDirty(false);
      notify(
        targetStatus === "SENT"
          ? "Invoice saved and marked as Sent"
          : "Invoice saved",
        "success"
      );
      if (!isEdit && data.invoice?.id) {
        router.replace(`/invoices/${data.invoice.id}`);
      } else {
        router.refresh();
      }
    } catch {
      notify("Network error while saving invoice", "error");
    } finally {
      setSaving(false);
    }
  }, [invoice, mode, notify, router]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveInvoice(mode === "create" ? "DRAFT" : undefined);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [saveInvoice, mode]);

  const handleDownloadPdf = async () => {
    setDownloadingPdf(true);
    try {
      const res = await fetch("/api/pdf/preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(invoice),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        notify(err.error || "Failed to generate PDF", "error");
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${invoice.invoiceNumber || "invoice"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      notify("PDF downloaded", "success");
    } catch {
      notify("Error generating PDF", "error");
    } finally {
      setDownloadingPdf(false);
    }
  };

  const inputClass =
    "w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB] transition-colors duration-150";
  const labelClass =
    "block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1";

  return (
    <div className="flex flex-col min-h-screen">
      {/* Top Sticky Action Bar */}
      <div className="no-print sticky top-0 lg:top-0 z-20 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/invoices"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors duration-150"
              aria-label="Back to invoices"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-heading text-base font-semibold">
                  {mode === "create"
                    ? "New Invoice"
                    : `Edit ${invoice.invoiceNumber}`}
                </h1>
                <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                  {saving ? (
                    "Saving..."
                  ) : isDirty ? (
                    "Unsaved changes"
                  ) : (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      Saved
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>

          {/* Mobile Edit/Preview Segmented Toggle */}
          <div className="flex lg:hidden rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setMobileTab("edit")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors duration-150 ${
                mobileTab === "edit"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <FileEdit className="w-3.5 h-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => setMobileTab("preview")}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors duration-150 ${
                mobileTab === "preview"
                  ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              Preview
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors duration-150"
            >
              <Printer className="w-3.5 h-3.5" />
              Print
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={downloadingPdf}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors duration-150 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              {downloadingPdf ? "Generating..." : "Download PDF"}
            </button>
            <button
              type="button"
              onClick={() => saveInvoice(mode === "create" ? "DRAFT" : undefined)}
              disabled={saving}
              title="Save Draft (Ctrl+S)"
              className="btn-press inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              Save Draft
            </button>
            <button
              type="button"
              onClick={() => saveInvoice("SENT")}
              disabled={saving}
              className="btn-press inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-medium disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              Save & Mark Sent
            </button>
          </div>
        </div>

        {validationError && (
          <div
            role="alert"
            className="mt-2 px-3 py-2 rounded-lg bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-xs font-medium text-red-700 dark:text-red-300"
          >
            {validationError}
          </div>
        )}
      </div>

      {/* Split Screen Workspace */}
      <div className="flex-1 flex flex-col lg:flex-row">
        {/* LEFT PANE: Form Editor */}
        <div
          className={`no-print w-full lg:w-[48%] xl:w-[46%] border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 sm:p-6 space-y-8 ${
            mobileTab === "preview" ? "hidden lg:block" : "block"
          }`}
        >
          {/* 1. Template & Branding */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-sm font-semibold text-slate-900 dark:text-slate-100">
                Template & Branding
              </h2>
              <div className="flex items-center gap-1.5">
                {ACCENT_PRESETS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`Select accent color ${color}`}
                    onClick={() => updateField("accentColor", color)}
                    className={`w-5 h-5 rounded-full border transition-transform duration-150 ${
                      invoice.accentColor === color
                        ? "scale-110 ring-2 ring-offset-2 ring-slate-400"
                        : "border-slate-300"
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Custom accent color"
                  value={invoice.accentColor}
                  onChange={(e) => updateField("accentColor", e.target.value)}
                  className="w-6 h-6 rounded cursor-pointer border-0 bg-transparent p-0"
                />
              </div>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {TEMPLATE_IDS.map((tpl) => (
                <button
                  key={tpl}
                  type="button"
                  onClick={() => updateField("templateId", tpl as TemplateId)}
                  className={`px-2 py-2 rounded-lg border text-xs font-medium capitalize transition-colors duration-150 ${
                    invoice.templateId === tpl
                      ? "border-[#2563EB] bg-blue-50 text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-400"
                      : "border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  {tpl}
                </button>
              ))}
            </div>
          </section>

          {/* 2. Invoice Metadata */}
          <section className="space-y-4 pt-6 border-t border-slate-200 dark:border-slate-800">
            <h2 className="font-heading text-sm font-semibold">
              Invoice Details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Invoice Number *</label>
                <input
                  type="text"
                  value={invoice.invoiceNumber}
                  onChange={(e) => updateField("invoiceNumber", e.target.value)}
                  className={`${inputClass} font-mono-num`}
                />
              </div>
              <div>
                <label className={labelClass}>Currency</label>
                <select
                  value={invoice.currency}
                  onChange={(e) =>
                    updateField("currency", e.target.value as CurrencyCode)
                  }
                  className={inputClass}
                >
                  {SUPPORTED_CURRENCIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} — {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Issue Date</label>
                <input
                  type="date"
                  value={invoice.issueDate}
                  onChange={(e) => updateField("issueDate", e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Due Date</label>
                <input
                  type="date"
                  value={invoice.dueDate}
                  onChange={(e) => updateField("dueDate", e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Payment Terms</label>
                <select
                  value={invoice.paymentTerms}
                  onChange={(e) => handleTermsChange(e.target.value)}
                  className={inputClass}
                >
                  {Object.keys(PAYMENT_TERMS_DAYS).map((term) => (
                    <option key={term} value={term}>
                      {term}
                    </option>
                  ))}
                  <option value="Custom">Custom</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>PO Number</label>
                <input
                  type="text"
                  placeholder="Optional"
                  value={invoice.poNumber}
                  onChange={(e) => updateField("poNumber", e.target.value)}
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Reference Number</label>
                <input
                  type="text"
                  placeholder="Optional project or contract reference"
                  value={invoice.referenceNumber}
                  onChange={(e) => updateField("referenceNumber", e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          {/* 3. Business Information */}
          <section className="space-y-4 pt-6 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-sm font-semibold">
                From (Your Business)
              </h2>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                <Upload className="w-3.5 h-3.5" />
                {invoice.businessSnapshot.logoDataUrl ? "Change Logo" : "Upload Logo"}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>
            </div>
            {invoice.businessSnapshot.logoDataUrl && (
              <div className="flex items-center gap-3 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50">
                <img
                  src={invoice.businessSnapshot.logoDataUrl}
                  alt="Business logo"
                  className="h-9 w-auto object-contain"
                />
                <button
                  type="button"
                  onClick={() =>
                    updateField("businessSnapshot", {
                      ...invoice.businessSnapshot,
                      logoDataUrl: null,
                    })
                  }
                  className="text-xs text-red-600 hover:underline ml-auto"
                >
                  Remove
                </button>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className={labelClass}>Business Name *</label>
                <input
                  type="text"
                  value={invoice.businessSnapshot.name}
                  onChange={(e) =>
                    updateField("businessSnapshot", {
                      ...invoice.businessSnapshot,
                      name: e.target.value,
                    })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Email</label>
                <input
                  type="email"
                  value={invoice.businessSnapshot.email}
                  onChange={(e) =>
                    updateField("businessSnapshot", {
                      ...invoice.businessSnapshot,
                      email: e.target.value,
                    })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Phone</label>
                <input
                  type="text"
                  value={invoice.businessSnapshot.phone}
                  onChange={(e) =>
                    updateField("businessSnapshot", {
                      ...invoice.businessSnapshot,
                      phone: e.target.value,
                    })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Website</label>
                <input
                  type="text"
                  value={invoice.businessSnapshot.website}
                  onChange={(e) =>
                    updateField("businessSnapshot", {
                      ...invoice.businessSnapshot,
                      website: e.target.value,
                    })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Tax ID / GSTIN</label>
                <input
                  type="text"
                  value={
                    invoice.businessSnapshot.gstin ||
                    invoice.businessSnapshot.taxId
                  }
                  onChange={(e) =>
                    updateField("businessSnapshot", {
                      ...invoice.businessSnapshot,
                      taxId: e.target.value,
                      gstin: invoice.gstMode !== "none" ? e.target.value : invoice.businessSnapshot.gstin,
                    })
                  }
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Business Address</label>
                <textarea
                  rows={2}
                  value={invoice.businessSnapshot.address}
                  onChange={(e) =>
                    updateField("businessSnapshot", {
                      ...invoice.businessSnapshot,
                      address: e.target.value,
                    })
                  }
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          {/* 4. Client Information */}
          <section className="space-y-4 pt-6 border-t border-slate-200 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-heading text-sm font-semibold">
                Bill To (Client)
              </h2>
              <select
                aria-label="Select saved client"
                value={invoice.clientId || ""}
                onChange={(e) => handleSelectClient(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
              >
                <option value="">Choose saved client...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.company ? `${c.company} (${c.name})` : c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Client Name *</label>
                <input
                  type="text"
                  value={invoice.clientSnapshot.name}
                  onChange={(e) =>
                    updateField("clientSnapshot", {
                      ...invoice.clientSnapshot,
                      name: e.target.value,
                    })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Company Name</label>
                <input
                  type="text"
                  value={invoice.clientSnapshot.company}
                  onChange={(e) =>
                    updateField("clientSnapshot", {
                      ...invoice.clientSnapshot,
                      company: e.target.value,
                    })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Client Email</label>
                <input
                  type="email"
                  value={invoice.clientSnapshot.email}
                  onChange={(e) =>
                    updateField("clientSnapshot", {
                      ...invoice.clientSnapshot,
                      email: e.target.value,
                    })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Client Phone</label>
                <input
                  type="text"
                  value={invoice.clientSnapshot.phone}
                  onChange={(e) =>
                    updateField("clientSnapshot", {
                      ...invoice.clientSnapshot,
                      phone: e.target.value,
                    })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Client Tax ID / GSTIN</label>
                <input
                  type="text"
                  value={invoice.clientSnapshot.taxId}
                  onChange={(e) =>
                    updateField("clientSnapshot", {
                      ...invoice.clientSnapshot,
                      taxId: e.target.value,
                    })
                  }
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Billing Address</label>
                <textarea
                  rows={2}
                  value={invoice.clientSnapshot.billingAddress}
                  onChange={(e) =>
                    updateField("clientSnapshot", {
                      ...invoice.clientSnapshot,
                      billingAddress: e.target.value,
                    })
                  }
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          {/* 5. Line Items */}
          <section className="space-y-4 pt-6 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-sm font-semibold">Line Items</h2>
              <button
                type="button"
                onClick={addItem}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-[#2563EB] dark:text-blue-400 text-xs font-medium hover:bg-blue-100 dark:hover:bg-blue-900/60 transition-colors duration-150"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Item
              </button>
            </div>

            <div className="space-y-3">
              {invoice.items.map((item, idx) => {
                const calcItem = calculated.items[idx];
                return (
                  <div
                    key={item.id ?? `item-${idx}`}
                    className="animate-fade-in p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 space-y-3 transition-all duration-150"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-500">
                        Item #{idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveItem(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Move item up"
                          className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveItem(idx, 1)}
                          disabled={idx === invoice.items.length - 1}
                          aria-label="Move item down"
                          className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeItem(idx)}
                          aria-label="Remove item"
                          className="p-1 rounded text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="sm:col-span-2">
                        <input
                          type="text"
                          placeholder="Item or service name *"
                          value={item.name}
                          onChange={(e) =>
                            updateItem(idx, { name: e.target.value })
                          }
                          className={inputClass}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <input
                          type="text"
                          placeholder="Description (optional)"
                          value={item.description}
                          onChange={(e) =>
                            updateItem(idx, { description: e.target.value })
                          }
                          className={inputClass}
                        />
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:col-span-2">
                        <div>
                          <label className={labelClass}>Qty</label>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={item.quantity}
                            onChange={(e) =>
                              updateItem(idx, {
                                quantity: parseFloat(e.target.value) || 0,
                              })
                            }
                            className={`${inputClass} font-mono-num`}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Unit Price</label>
                          <input
                            type="number"
                            min={0}
                            step="any"
                            value={item.unitPrice}
                            onChange={(e) =>
                              updateItem(idx, {
                                unitPrice: parseFloat(e.target.value) || 0,
                              })
                            }
                            className={`${inputClass} font-mono-num`}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Disc %</label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="any"
                            value={item.discountPercent}
                            onChange={(e) =>
                              updateItem(idx, {
                                discountPercent: parseFloat(e.target.value) || 0,
                              })
                            }
                            className={`${inputClass} font-mono-num`}
                          />
                        </div>
                        <div>
                          <label className={labelClass}>Tax %</label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            step="any"
                            value={item.taxRate}
                            onChange={(e) =>
                              updateItem(idx, {
                                taxRate: parseFloat(e.target.value) || 0,
                              })
                            }
                            className={`${inputClass} font-mono-num`}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end text-xs text-slate-500">
                      Line Total:{" "}
                      <span className="ml-1.5 font-mono-num font-semibold text-slate-900 dark:text-slate-100">
                        {formatCurrency(
                          calcItem?.lineTotal ?? 0,
                          invoice.currency
                        )}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 6. Financial Adjustments & GST */}
          <section className="space-y-4 pt-6 border-t border-slate-200 dark:border-slate-800">
            <h2 className="font-heading text-sm font-semibold">
              Taxes, Discounts & Payments
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Tax / GST Mode</label>
                <select
                  value={invoice.gstMode}
                  onChange={(e) =>
                    updateField("gstMode", e.target.value as GstMode)
                  }
                  className={inputClass}
                >
                  <option value="none">Standard Tax</option>
                  <option value="intrastate">Indian GST — Intrastate (CGST + SGST)</option>
                  <option value="interstate">Indian GST — Interstate (IGST)</option>
                </select>
              </div>
              <div>
                <label className={labelClass}>Overall Discount</label>
                <div className="flex gap-2">
                  <select
                    value={invoice.overallDiscountType}
                    onChange={(e) =>
                      updateField(
                        "overallDiscountType",
                        e.target.value as "percentage" | "fixed"
                      )
                    }
                    className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                  >
                    <option value="percentage">%</option>
                    <option value="fixed">Fixed</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={invoice.overallDiscountValue}
                    onChange={(e) =>
                      updateField(
                        "overallDiscountValue",
                        parseFloat(e.target.value) || 0
                      )
                    }
                    className={`${inputClass} font-mono-num`}
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Shipping / Extra Charges</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={invoice.shippingAmount}
                  onChange={(e) =>
                    updateField(
                      "shippingAmount",
                      parseFloat(e.target.value) || 0
                    )
                  }
                  className={`${inputClass} font-mono-num`}
                />
              </div>
              <div>
                <label className={labelClass}>Amount Already Paid</label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={invoice.amountPaid}
                  onChange={(e) =>
                    updateField("amountPaid", parseFloat(e.target.value) || 0)
                  }
                  className={`${inputClass} font-mono-num`}
                />
              </div>
            </div>
          </section>

          {/* 7. Notes, Terms & Payment Instructions */}
          <section className="space-y-4 pt-6 border-t border-slate-200 dark:border-slate-800">
            <h2 className="font-heading text-sm font-semibold">
              Notes & Payment Instructions
            </h2>
            <div>
              <label className={labelClass}>Payment Instructions</label>
              <textarea
                rows={2}
                value={invoice.paymentInstructions}
                onChange={(e) =>
                  updateField("paymentInstructions", e.target.value)
                }
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Notes</label>
              <textarea
                rows={2}
                value={invoice.notes}
                onChange={(e) => updateField("notes", e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Terms & Conditions</label>
              <textarea
                rows={2}
                value={invoice.terms}
                onChange={(e) => updateField("terms", e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>Footer Text</label>
              <input
                type="text"
                placeholder="Optional custom footer"
                value={invoice.footerText}
                onChange={(e) => updateField("footerText", e.target.value)}
                className={inputClass}
              />
            </div>
          </section>
        </div>

        {/* RIGHT PANE: Sticky Live Invoice Preview */}
        <div
          className={`flex-1 bg-slate-100 dark:bg-[#090D16] p-4 sm:p-6 lg:p-8 overflow-y-auto ${
            mobileTab === "edit" ? "hidden lg:block" : "block"
          }`}
        >
          <div className="no-print flex items-center justify-between max-w-[794px] mx-auto mb-4">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Live Document Preview •{" "}
              <span className="capitalize">{invoice.templateId}</span> Template
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() =>
                  setPreviewScale((s) => Math.max(0.6, Math.round((s - 0.1) * 10) / 10))
                }
                className="p-1.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-mono-num w-11 text-center text-slate-600 dark:text-slate-300">
                {Math.round(previewScale * 100)}%
              </span>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() =>
                  setPreviewScale((s) => Math.min(1.1, Math.round((s + 0.1) * 10) / 10))
                }
                className="p-1.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="lg:sticky lg:top-20">
            <InvoicePreview invoice={previewInvoice} scale={previewScale} />
          </div>
        </div>
      </div>
    </div>
  );
}
