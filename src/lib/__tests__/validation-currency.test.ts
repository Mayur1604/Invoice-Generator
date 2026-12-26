import { describe, expect, it } from "vitest";
import { formatCurrency, formatCurrencyForPdf } from "@/lib/currency";
import { invoicePayloadSchema, isSafeLogoDataUrl } from "@/lib/validation";

describe("Validation & Currency", () => {
  it("formats currencies properly for UI and ASCII-safe PDF", () => {
    expect(formatCurrency(1234.5, "USD")).toBe("$1,234.50");
    expect(formatCurrency(5000, "JPY")).toBe("¥5,000");
    expect(formatCurrencyForPdf(1500, "INR")).toBe("Rs. 1,500.00");
  });

  it("rejects unsafe SVG or malformed logo data URLs and allows PNG/JPEG/WebP", () => {
    expect(
      isSafeLogoDataUrl("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=")
    ).toBe(false);
    expect(isSafeLogoDataUrl("data:text/html;base64,PGgxPkZha2U8L2gxPg==")).toBe(
      false
    );
    expect(isSafeLogoDataUrl("data:image/png;base64,iVBORw0KGgo=")).toBe(true);
    expect(isSafeLogoDataUrl(null)).toBe(true);
  });

  it("rejects invoices where dueDate is before issueDate", () => {
    const parsed = invoicePayloadSchema.safeParse({
      invoiceNumber: "INV-2001",
      status: "DRAFT",
      issueDate: "2026-05-10",
      dueDate: "2026-05-01",
      currency: "USD",
      templateId: "modern",
      accentColor: "#2563EB",
      businessSnapshot: { name: "Studio" },
      clientSnapshot: { name: "Client" },
      items: [
        {
          name: "Service",
          description: "",
          quantity: 1,
          unitPrice: 100,
          discountPercent: 0,
          taxRate: 0,
        },
      ],
    });
    expect(parsed.success).toBe(false);
  });
});
