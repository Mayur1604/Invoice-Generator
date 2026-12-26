import { describe, expect, it } from "vitest";
import {
  calculateInvoiceTotals,
  resolveInvoiceStatus,
  roundMoney,
} from "@/lib/calculations";

describe("Financial Calculations", () => {
  it("rounds floating point numbers accurately without binary drift", () => {
    expect(roundMoney(0.1 + 0.2, 2)).toBe(0.3);
    expect(roundMoney(19.99 * 3, 2)).toBe(59.97);
    expect(roundMoney(1.005, 2)).toBe(1.01);
  });

  it("calculates line items, item discounts, overall discount, tax, shipping, and balance due", () => {
    const result = calculateInvoiceTotals({
      items: [
        {
          name: "Design",
          description: "",
          quantity: 2,
          unitPrice: 500,
          discountPercent: 10,
          taxRate: 10,
        },
        {
          name: "Dev",
          description: "",
          quantity: 1,
          unitPrice: 1000,
          discountPercent: 0,
          taxRate: 10,
        },
      ],
      overallDiscountType: "fixed",
      overallDiscountValue: 100,
      shippingAmount: 50,
      amountPaid: 500,
      gstMode: "none",
    });

    // Item 1: 1000 - 100 = 900, tax 90
    // Item 2: 1000 - 0 = 1000, tax 100
    expect(result.subtotal).toBe(2000);
    expect(result.itemDiscountTotal).toBe(100);
    expect(result.overallDiscountAmount).toBe(100);
    // Net after item discount = 1900; after overall discount = 1800 -> ratio 1800/1900
    expect(result.taxTotal).toBe(180);
    expect(result.total).toBe(2030);
    expect(result.balanceDue).toBe(1530);
  });

  it("splits intrastate GST into CGST and SGST accurately for odd cents", () => {
    const result = calculateInvoiceTotals({
      items: [
        {
          name: "Consulting",
          description: "",
          quantity: 1,
          unitPrice: 100.05,
          discountPercent: 0,
          taxRate: 18,
        },
      ],
      overallDiscountType: "percentage",
      overallDiscountValue: 0,
      shippingAmount: 0,
      amountPaid: 0,
      gstMode: "intrastate",
    });

    expect(result.taxTotal).toBe(18.01);
    expect(roundMoney(result.cgstTotal + result.sgstTotal, 2)).toBe(18.01);
    expect(result.igstTotal).toBe(0);
  });

  it("assigns full tax to IGST in interstate GST mode", () => {
    const result = calculateInvoiceTotals({
      items: [
        {
          name: "Cloud Audit",
          description: "",
          quantity: 1,
          unitPrice: 1000,
          discountPercent: 0,
          taxRate: 18,
        },
      ],
      overallDiscountType: "percentage",
      overallDiscountValue: 0,
      shippingAmount: 0,
      amountPaid: 0,
      gstMode: "interstate",
    });

    expect(result.taxTotal).toBe(180);
    expect(result.igstTotal).toBe(180);
    expect(result.cgstTotal).toBe(0);
    expect(result.sgstTotal).toBe(0);
  });

  it("resolves invoice status accurately for paid, partial, and overdue", () => {
    const now = new Date("2026-06-15T12:00:00Z");
    expect(resolveInvoiceStatus("SENT", "2026-06-01", 0, 500, 500, now)).toBe(
      "PAID"
    );
    expect(resolveInvoiceStatus("SENT", "2026-06-01", 100, 0, 500, now)).toBe(
      "OVERDUE"
    );
    expect(resolveInvoiceStatus("SENT", "2026-06-30", 200, 300, 500, now)).toBe(
      "PARTIAL"
    );
    expect(resolveInvoiceStatus("DRAFT", "2026-06-01", 500, 0, 500, now)).toBe(
      "DRAFT"
    );
  });
});
