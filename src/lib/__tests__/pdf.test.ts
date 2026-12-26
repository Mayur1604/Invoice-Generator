import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { generateInvoicePdf } from "@/lib/pdf/generateInvoicePdf";
import type { InvoiceData, TemplateId } from "@/types/invoice";

function makeSampleInvoice(itemCount = 2, templateId: TemplateId = "modern"): InvoiceData {
  return {
    invoiceNumber: "INV-9001",
    status: "SENT",
    issueDate: "2026-05-01",
    dueDate: "2026-05-31",
    paymentTerms: "Net 30",
    currency: "USD",
    poNumber: "PO-77",
    referenceNumber: "REF-12",
    templateId,
    accentColor: "#2563EB",
    businessSnapshot: {
      name: "Northstar Digital Studio",
      address: "420 Market St, San Francisco, CA",
      email: "billing@northstar.co",
      phone: "+1 415 555 0100",
      website: "https://northstar.co",
      taxId: "EIN 84-2910482",
    },
    clientSnapshot: {
      name: "Elena Rostova",
      company: "Vanguard Logistics",
      email: "ap@vanguard.io",
      phone: "+1 312 555 0148",
      billingAddress: "233 S Wacker Dr, Chicago, IL",
      taxId: "US-92-4810291",
    },
    gstMode: "none",
    overallDiscountType: "percentage",
    overallDiscountValue: 5,
    shippingAmount: 25,
    amountPaid: 100,
    notes: "Thank you for your business.",
    terms: "Net 30 payment terms apply.",
    paymentInstructions: "Wire to Mercury Bank.",
    footerText: "Northstar Digital Studio LLC",
    items: Array.from({ length: itemCount }, (_, i) => ({
      name: `Line Item #${i + 1}`,
      description: `Deliverable description for item ${i + 1}`,
      quantity: 2,
      unitPrice: 150,
      discountPercent: 0,
      taxRate: 8.5,
    })),
  };
}

describe("PDF Generation Engine", () => {
  it("generates valid PDFs for all 5 templates", async () => {
    const templates: TemplateId[] = [
      "minimal",
      "modern",
      "corporate",
      "creative",
      "professional",
    ];
    for (const tpl of templates) {
      const bytes = await generateInvoicePdf(makeSampleInvoice(2, tpl), "A4");
      expect(bytes.length).toBeGreaterThan(1000);
      const header = Buffer.from(bytes.slice(0, 5)).toString("ascii");
      expect(header).toBe("%PDF-");
    }
  });

  it("paginates long item lists across multiple pages without clipping", async () => {
    const bytes = await generateInvoicePdf(makeSampleInvoice(45, "modern"), "A4");
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBeGreaterThan(1);
  });

  it("respects LETTER page dimensions when configured", async () => {
    const bytes = await generateInvoicePdf(
      makeSampleInvoice(1, "minimal"),
      "LETTER"
    );
    const doc = await PDFDocument.load(bytes);
    const page = doc.getPage(0);
    expect(Math.round(page.getWidth())).toBe(612);
    expect(Math.round(page.getHeight())).toBe(792);
  });
});
