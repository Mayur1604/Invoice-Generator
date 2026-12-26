"use client";

import React from "react";
import type { InvoiceData, TemplateId } from "@/types/invoice";
import { calculateInvoiceTotals } from "@/lib/calculations";
import { formatCurrency, getCurrencyMeta } from "@/lib/currency";
import { StatusBadge } from "@/components/StatusBadge";

interface InvoicePreviewProps {
  invoice: InvoiceData;
  scale?: number;
}

export function InvoicePreview({ invoice, scale = 1 }: InvoicePreviewProps) {
  const currencyMeta = getCurrencyMeta(invoice.currency);
  const totals =
    invoice.calculated ??
    calculateInvoiceTotals({
      items: invoice.items,
      overallDiscountType: invoice.overallDiscountType,
      overallDiscountValue: invoice.overallDiscountValue,
      shippingAmount: invoice.shippingAmount,
      amountPaid: invoice.amountPaid,
      gstMode: invoice.gstMode,
      decimals: currencyMeta.decimals,
    });

  const fmt = (n: number) => formatCurrency(n, invoice.currency);
  const template: TemplateId = invoice.templateId || "modern";
  const accent = invoice.accentColor || "#2563EB";
  const isCorporate = template === "corporate";
  const isCreative = template === "creative";
  const isMinimal = template === "minimal";
  const isProfessional = template === "professional";

  return (
    <div
      className="origin-top transition-transform duration-150"
      style={{
        transform: scale !== 1 ? `scale(${scale})` : undefined,
        width: scale !== 1 ? `${100 / scale}%` : "100%",
      }}
    >
      <article
        aria-label="Live invoice preview"
        className="relative bg-white text-slate-900 shadow-sm border border-slate-200 rounded-sm overflow-hidden mx-auto max-w-[794px] min-h-[1040px] flex flex-col justify-between"
      >
        {/* Template-specific Top/Side Chrome */}
        {template === "modern" && (
          <div className="h-2 w-full" style={{ backgroundColor: accent }} />
        )}
        {isCreative && (
          <div
            className="absolute inset-y-0 left-0 w-3.5"
            style={{ backgroundColor: accent }}
          />
        )}

        <div className={`flex-1 flex flex-col ${isCreative ? "pl-8 pr-8 py-8" : "p-8 sm:p-10"}`}>
          {/* Header */}
          <header
            className={`flex flex-col sm:flex-row sm:items-start justify-between gap-6 pb-6 ${
              isCorporate
                ? "-mx-8 sm:-mx-10 -mt-8 sm:-mt-10 px-8 sm:px-10 py-8 bg-slate-900 text-white border-b-4"
                : "border-b border-slate-200"
            }`}
            style={isCorporate ? { borderBottomColor: accent } : undefined}
          >
            <div className="space-y-1.5 max-w-xs">
              {invoice.businessSnapshot.logoDataUrl && (
                <img
                  src={invoice.businessSnapshot.logoDataUrl}
                  alt={`${invoice.businessSnapshot.name} logo`}
                  className="h-10 w-auto max-w-[140px] object-contain mb-2"
                />
              )}
              <h2 className="font-heading text-lg font-bold tracking-tight">
                {invoice.businessSnapshot.name || "Your Business Name"}
              </h2>
              {invoice.businessSnapshot.address && (
                <p
                  className={`text-xs whitespace-pre-line leading-relaxed ${
                    isCorporate ? "text-slate-300" : "text-slate-500"
                  }`}
                >
                  {invoice.businessSnapshot.address}
                </p>
              )}
              <div
                className={`text-xs flex flex-wrap gap-x-3 gap-y-0.5 ${
                  isCorporate ? "text-slate-300" : "text-slate-500"
                }`}
              >
                {invoice.businessSnapshot.email && (
                  <span>{invoice.businessSnapshot.email}</span>
                )}
                {invoice.businessSnapshot.phone && (
                  <span>{invoice.businessSnapshot.phone}</span>
                )}
                {invoice.businessSnapshot.website && (
                  <span>{invoice.businessSnapshot.website}</span>
                )}
              </div>
              {(invoice.businessSnapshot.gstin ||
                invoice.businessSnapshot.taxId) && (
                <p
                  className={`text-[11px] font-mono-num ${
                    isCorporate ? "text-slate-300" : "text-slate-500"
                  }`}
                >
                  {invoice.businessSnapshot.gstin
                    ? `GSTIN: ${invoice.businessSnapshot.gstin}`
                    : `Tax ID: ${invoice.businessSnapshot.taxId}`}
                </p>
              )}
            </div>

            <div className="sm:text-right space-y-2">
              <div
                className="font-heading text-2xl font-bold tracking-tight"
                style={{
                  color: isCorporate
                    ? "#FFFFFF"
                    : isMinimal
                    ? "#0F172A"
                    : accent,
                }}
              >
                INVOICE
              </div>
              <div className="font-mono-num text-sm font-semibold">
                #{invoice.invoiceNumber || "INV-1001"}
              </div>
              <div className="sm:flex sm:justify-end">
                <StatusBadge status={invoice.status} />
              </div>
            </div>
          </header>

          {/* Bill To & Invoice Metadata */}
          <section
            className={`grid grid-cols-1 sm:grid-cols-2 gap-6 py-6 ${
              isProfessional ? "bg-slate-50/70 -mx-4 px-4 rounded-lg my-4" : ""
            }`}
          >
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Bill To
              </p>
              <p className="text-sm font-semibold text-slate-900">
                {invoice.clientSnapshot.name || "Client Name"}
              </p>
              {invoice.clientSnapshot.company && (
                <p className="text-xs font-medium text-slate-700">
                  {invoice.clientSnapshot.company}
                </p>
              )}
              {invoice.clientSnapshot.billingAddress && (
                <p className="text-xs text-slate-500 whitespace-pre-line leading-relaxed">
                  {invoice.clientSnapshot.billingAddress}
                </p>
              )}
              {invoice.clientSnapshot.email && (
                <p className="text-xs text-slate-500">
                  {invoice.clientSnapshot.email}
                </p>
              )}
              {invoice.clientSnapshot.taxId && (
                <p className="text-[11px] font-mono-num text-slate-500">
                  Tax ID: {invoice.clientSnapshot.taxId}
                </p>
              )}
            </div>

            <div className="space-y-1.5 text-xs sm:justify-self-end sm:min-w-[220px]">
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Issue Date</span>
                <span className="font-mono-num font-medium text-slate-900">
                  {invoice.issueDate}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Due Date</span>
                <span className="font-mono-num font-medium text-slate-900">
                  {invoice.dueDate}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Terms</span>
                <span className="font-medium text-slate-900">
                  {invoice.paymentTerms || "Net 30"}
                </span>
              </div>
              <div className="flex justify-between gap-4">
                <span className="text-slate-500">Currency</span>
                <span className="font-mono-num font-medium text-slate-900">
                  {invoice.currency}
                </span>
              </div>
              {invoice.poNumber && (
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">PO Number</span>
                  <span className="font-mono-num font-medium text-slate-900">
                    {invoice.poNumber}
                  </span>
                </div>
              )}
              {invoice.referenceNumber && (
                <div className="flex justify-between gap-4">
                  <span className="text-slate-500">Reference</span>
                  <span className="font-mono-num font-medium text-slate-900">
                    {invoice.referenceNumber}
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* Line Items Table */}
          <section className="mt-2 flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr
                  className="text-[11px] font-semibold uppercase tracking-wider"
                  style={{
                    backgroundColor: isProfessional
                      ? "#0F172A"
                      : isMinimal
                      ? "#F8FAFC"
                      : `${accent}14`,
                    color: isProfessional
                      ? "#FFFFFF"
                      : isMinimal
                      ? "#64748B"
                      : accent,
                  }}
                >
                  <th className="py-2.5 px-3 rounded-l-sm">Item & Description</th>
                  <th className="py-2.5 px-2 text-right">Qty</th>
                  <th className="py-2.5 px-2 text-right">Rate</th>
                  <th className="py-2.5 px-2 text-right">Tax</th>
                  <th className="py-2.5 px-3 text-right rounded-r-sm">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {totals.items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-8 text-center text-slate-400 italic"
                    >
                      Add line items on the left to preview them here.
                    </td>
                  </tr>
                ) : (
                  totals.items.map((item, idx) => (
                    <tr
                      key={item.id ?? idx}
                      className={
                        !isMinimal && idx % 2 === 1 ? "bg-slate-50/70" : ""
                      }
                    >
                      <td className="py-3 px-3 align-top">
                        <div className="font-semibold text-slate-900">
                          {item.name || "Untitled item"}
                        </div>
                        {item.description && (
                          <div className="text-slate-500 mt-0.5 whitespace-pre-line">
                            {item.description}
                          </div>
                        )}
                        {item.discountPercent > 0 && (
                          <div
                            className="text-[11px] mt-0.5 font-medium"
                            style={{ color: accent }}
                          >
                            Discount: {item.discountPercent}%
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-2 text-right align-top font-mono-num">
                        {item.quantity}
                      </td>
                      <td className="py-3 px-2 text-right align-top font-mono-num">
                        {fmt(item.unitPrice)}
                      </td>
                      <td className="py-3 px-2 text-right align-top font-mono-num">
                        {item.taxRate}%
                      </td>
                      <td className="py-3 px-3 text-right align-top font-mono-num font-semibold text-slate-900">
                        {fmt(item.lineTotal)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </section>

          {/* Totals & Payment Info */}
          <section className="mt-8 pt-6 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-8">
            <div className="space-y-4">
              {invoice.paymentInstructions && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Payment Instructions
                  </p>
                  <p className="text-xs text-slate-700 whitespace-pre-line leading-relaxed">
                    {invoice.paymentInstructions}
                  </p>
                </div>
              )}
              {invoice.notes && (
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    Notes
                  </p>
                  <p className="text-xs text-slate-600 whitespace-pre-line leading-relaxed">
                    {invoice.notes}
                  </p>
                </div>
              )}
            </div>

            <div className="space-y-2 text-xs sm:justify-self-end w-full sm:max-w-[260px]">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono-num text-slate-900">
                  {fmt(totals.subtotal)}
                </span>
              </div>
              {totals.itemDiscountTotal > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Item Discounts</span>
                  <span className="font-mono-num text-emerald-700">
                    -{fmt(totals.itemDiscountTotal)}
                  </span>
                </div>
              )}
              {totals.overallDiscountAmount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>
                    {invoice.overallDiscountType === "percentage"
                      ? `Discount (${invoice.overallDiscountValue}%)`
                      : "Overall Discount"}
                  </span>
                  <span className="font-mono-num text-emerald-700">
                    -{fmt(totals.overallDiscountAmount)}
                  </span>
                </div>
              )}

              {invoice.gstMode === "intrastate" && totals.taxTotal > 0 ? (
                <>
                  <div className="flex justify-between text-slate-600">
                    <span>CGST</span>
                    <span className="font-mono-num text-slate-900">
                      {fmt(totals.cgstTotal)}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>SGST</span>
                    <span className="font-mono-num text-slate-900">
                      {fmt(totals.sgstTotal)}
                    </span>
                  </div>
                </>
              ) : invoice.gstMode === "interstate" && totals.taxTotal > 0 ? (
                <div className="flex justify-between text-slate-600">
                  <span>IGST</span>
                  <span className="font-mono-num text-slate-900">
                    {fmt(totals.igstTotal)}
                  </span>
                </div>
              ) : totals.taxTotal > 0 ? (
                <div className="flex justify-between text-slate-600">
                  <span>Tax</span>
                  <span className="font-mono-num text-slate-900">
                    {fmt(totals.taxTotal)}
                  </span>
                </div>
              ) : null}

              {invoice.shippingAmount > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Shipping</span>
                  <span className="font-mono-num text-slate-900">
                    {fmt(invoice.shippingAmount)}
                  </span>
                </div>
              )}

              <div className="flex justify-between pt-2 border-t border-slate-200 font-semibold text-sm text-slate-900">
                <span>Total</span>
                <span className="font-mono-num">{fmt(totals.total)}</span>
              </div>

              {totals.amountPaid > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Amount Paid</span>
                  <span className="font-mono-num text-emerald-700">
                    -{fmt(totals.amountPaid)}
                  </span>
                </div>
              )}

              <div
                className="flex justify-between items-center px-3 py-2 rounded-md font-semibold text-sm mt-2"
                style={{
                  backgroundColor: `${accent}14`,
                  color: accent,
                }}
              >
                <span>Balance Due</span>
                <span className="font-mono-num">{fmt(totals.balanceDue)}</span>
              </div>
            </div>
          </section>

          {/* Terms & Footer */}
          {(invoice.terms || invoice.footerText) && (
            <footer className="mt-8 pt-4 border-t border-slate-200 space-y-2">
              {invoice.terms && (
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Terms & Conditions
                  </p>
                  <p className="text-[11px] text-slate-500 whitespace-pre-line">
                    {invoice.terms}
                  </p>
                </div>
              )}
              {invoice.footerText && (
                <p className="text-[11px] text-slate-400 pt-1">
                  {invoice.footerText}
                </p>
              )}
            </footer>
          )}
        </div>
      </article>
    </div>
  );
}
