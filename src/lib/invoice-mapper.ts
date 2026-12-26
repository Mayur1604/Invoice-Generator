import type { Invoice, InvoiceItem } from "@prisma/client";
import type {
  BusinessSnapshot,
  ClientSnapshot,
  CurrencyCode,
  DiscountType,
  GstMode,
  InvoiceData,
  InvoiceStatus,
  TemplateId,
} from "@/types/invoice";
import { resolveInvoiceStatus } from "@/lib/calculations";

function safeJsonParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function mapPrismaInvoiceToDto(
  inv: Invoice & { items: InvoiceItem[] }
): InvoiceData {
  const issueDate = inv.issueDate.toISOString().slice(0, 10);
  const dueDate = inv.dueDate.toISOString().slice(0, 10);
  const effectiveStatus = resolveInvoiceStatus(
    inv.status as InvoiceStatus,
    dueDate,
    inv.balanceDue,
    inv.amountPaid,
    inv.total
  );

  const items = [...inv.items]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((it) => ({
      id: it.id,
      sortOrder: it.sortOrder,
      name: it.name,
      description: it.description,
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      discountPercent: it.discountPercent,
      taxRate: it.taxRate,
      lineSubtotal: it.lineSubtotal,
      lineDiscount: it.lineDiscount,
      lineTax: it.lineTax,
      lineTotal: it.lineTotal,
    }));

  return {
    id: inv.id,
    clientId: inv.clientId,
    invoiceNumber: inv.invoiceNumber,
    status: effectiveStatus,
    issueDate,
    dueDate,
    paymentTerms: inv.paymentTerms,
    currency: inv.currency as CurrencyCode,
    poNumber: inv.poNumber,
    referenceNumber: inv.referenceNumber,
    templateId: inv.templateId as TemplateId,
    accentColor: inv.accentColor,
    businessSnapshot: safeJsonParse<BusinessSnapshot>(inv.businessSnapshot, {
      name: "",
      address: "",
      email: "",
      phone: "",
      website: "",
      taxId: "",
    }),
    clientSnapshot: safeJsonParse<ClientSnapshot>(inv.clientSnapshot, {
      name: "",
      company: "",
      email: "",
      phone: "",
      billingAddress: "",
      taxId: "",
    }),
    gstMode: inv.gstMode as GstMode,
    overallDiscountType: inv.overallDiscountType as DiscountType,
    overallDiscountValue: inv.overallDiscountValue,
    shippingAmount: inv.shippingAmount,
    amountPaid: inv.amountPaid,
    notes: inv.notes,
    terms: inv.terms,
    paymentInstructions: inv.paymentInstructions,
    footerText: inv.footerText,
    items,
    calculated: {
      items,
      subtotal: inv.subtotal,
      itemDiscountTotal: inv.itemDiscountTotal,
      overallDiscountAmount: inv.overallDiscountAmount,
      taxTotal: inv.taxTotal,
      cgstTotal: inv.cgstTotal,
      sgstTotal: inv.sgstTotal,
      igstTotal: inv.igstTotal,
      total: inv.total,
      amountPaid: inv.amountPaid,
      balanceDue: inv.balanceDue,
    },
    createdAt: inv.createdAt.toISOString(),
    updatedAt: inv.updatedAt.toISOString(),
  };
}
