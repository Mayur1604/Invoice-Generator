export type TemplateId =
  | "minimal"
  | "modern"
  | "corporate"
  | "creative"
  | "professional";

export type InvoiceStatus = "DRAFT" | "SENT" | "PAID" | "OVERDUE" | "PARTIAL";

export type GstMode = "none" | "intrastate" | "interstate";

export type DiscountType = "percentage" | "fixed";

export type PageSize = "A4" | "LETTER";

export type CurrencyCode =
  | "USD"
  | "EUR"
  | "GBP"
  | "INR"
  | "CAD"
  | "AUD"
  | "JPY"
  | "SGD"
  | "AED";

export interface BusinessSnapshot {
  name: string;
  logoDataUrl?: string | null;
  address: string;
  email: string;
  phone: string;
  website: string;
  taxId: string;
  gstEnabled?: boolean;
  gstin?: string;
  stateCode?: string;
}

export interface ClientSnapshot {
  name: string;
  company: string;
  email: string;
  phone: string;
  billingAddress: string;
  taxId: string;
  stateCode?: string;
}

export interface InvoiceItemInput {
  id?: string;
  sortOrder?: number;
  name: string;
  description: string;
  quantity: number;
  unitPrice: number;
  discountPercent: number;
  taxRate: number;
}

export interface CalculatedInvoiceItem extends InvoiceItemInput {
  sortOrder: number;
  lineSubtotal: number;
  lineDiscount: number;
  lineTax: number;
  lineTotal: number;
}

export interface InvoiceTotals {
  items: CalculatedInvoiceItem[];
  subtotal: number;
  itemDiscountTotal: number;
  overallDiscountAmount: number;
  taxTotal: number;
  cgstTotal: number;
  sgstTotal: number;
  igstTotal: number;
  total: number;
  amountPaid: number;
  balanceDue: number;
}

export interface InvoiceData {
  id?: string;
  clientId?: string | null;
  invoiceNumber: string;
  status: InvoiceStatus;
  issueDate: string; // YYYY-MM-DD
  dueDate: string; // YYYY-MM-DD
  paymentTerms: string;
  currency: CurrencyCode;
  poNumber: string;
  referenceNumber: string;
  templateId: TemplateId;
  accentColor: string;
  businessSnapshot: BusinessSnapshot;
  clientSnapshot: ClientSnapshot;
  gstMode: GstMode;
  overallDiscountType: DiscountType;
  overallDiscountValue: number;
  shippingAmount: number;
  amountPaid: number;
  notes: string;
  terms: string;
  paymentInstructions: string;
  footerText: string;
  items: InvoiceItemInput[];
  calculated?: InvoiceTotals;
  createdAt?: string;
  updatedAt?: string;
}

export interface ClientRecord {
  id: string;
  name: string;
  company: string;
  email: string;
  phone: string;
  billingAddress: string;
  taxId: string;
  stateCode: string;
  notes: string;
  createdAt: string;
  updatedAt: string;
  _count?: {
    invoices: number;
  };
  totalBilled?: number;
}

export interface BusinessProfileData {
  name: string;
  logoDataUrl: string | null;
  address: string;
  email: string;
  phone: string;
  website: string;
  taxId: string;
  gstEnabled: boolean;
  gstin: string;
  stateCode: string;
  defaultCurrency: CurrencyCode;
  defaultTaxRate: number;
  defaultPaymentTerms: string;
  invoicePrefix: string;
  nextInvoiceNumber: number;
  paymentInstructions: string;
  defaultNotes: string;
  defaultTerms: string;
}

export interface AppSettingsData {
  theme: "light" | "dark" | "system";
  defaultTemplate: TemplateId;
  defaultAccentColor: string;
  pageSize: PageSize;
}

export interface ActivityRecord {
  id: string;
  invoiceId: string | null;
  action: string;
  description: string;
  createdAt: string;
}

export interface DashboardMetrics {
  totalInvoices: number;
  paidInvoices: number;
  pendingInvoices: number;
  overdueInvoices: number;
  draftInvoices: number;
  totalRevenue: number;
  outstandingAmount: number;
  primaryCurrency: CurrencyCode;
}
