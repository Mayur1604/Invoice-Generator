import { z } from "zod";

export const TEMPLATE_IDS = [
  "minimal",
  "modern",
  "corporate",
  "creative",
  "professional",
] as const;

export const INVOICE_STATUSES = [
  "DRAFT",
  "SENT",
  "PAID",
  "OVERDUE",
  "PARTIAL",
] as const;

export const CURRENCY_CODES = [
  "USD",
  "EUR",
  "GBP",
  "INR",
  "CAD",
  "AUD",
  "JPY",
  "SGD",
  "AED",
] as const;

export const GST_MODES = ["none", "intrastate", "interstate"] as const;

const hexColorRegex = /^#[0-9a-fA-F]{6}$/;

/**
 * Validates raster image data URLs (PNG/JPEG/WebP) up to 1.5MB.
 * Rejects SVG/HTML/script data URLs to prevent XSS in previews & PDFs.
 */
export function isSafeLogoDataUrl(value: string | null | undefined): boolean {
  if (!value) return true;
  if (value.length > 2_000_000) return false;
  return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
}

export const businessSnapshotSchema = z.object({
  name: z.string().trim().min(1, "Business name is required").max(120),
  logoDataUrl: z
    .string()
    .nullable()
    .optional()
    .refine((v) => isSafeLogoDataUrl(v), {
      message: "Logo must be a valid PNG, JPEG, or WebP image under 1.5 MB",
    }),
  address: z.string().max(400).default(""),
  email: z.string().max(120).default(""),
  phone: z.string().max(40).default(""),
  website: z.string().max(160).default(""),
  taxId: z.string().max(80).default(""),
  gstEnabled: z.boolean().optional(),
  gstin: z.string().max(40).optional(),
  stateCode: z.string().max(20).optional(),
});

export const clientSnapshotSchema = z.object({
  name: z.string().trim().min(1, "Client name is required").max(120),
  company: z.string().max(120).default(""),
  email: z.string().max(120).default(""),
  phone: z.string().max(40).default(""),
  billingAddress: z.string().max(400).default(""),
  taxId: z.string().max(80).default(""),
  stateCode: z.string().max(20).optional(),
});

export const invoiceItemSchema = z.object({
  id: z.string().optional(),
  sortOrder: z.number().int().min(0).optional(),
  name: z.string().trim().min(1, "Item name is required").max(160),
  description: z.string().max(500).default(""),
  quantity: z.number().min(0, "Quantity must be >= 0").max(1_000_000),
  unitPrice: z.number().min(0, "Unit price must be >= 0").max(1_000_000_000),
  discountPercent: z.number().min(0).max(100).default(0),
  taxRate: z.number().min(0).max(100).default(0),
});

export const invoicePayloadSchema = z
  .object({
    clientId: z.string().nullable().optional(),
    invoiceNumber: z.string().trim().min(1, "Invoice number is required").max(60),
    status: z.enum(INVOICE_STATUSES).default("DRAFT"),
    issueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid issue date"),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Invalid due date"),
    paymentTerms: z.string().max(60).default("Net 30"),
    currency: z.enum(CURRENCY_CODES).default("USD"),
    poNumber: z.string().max(60).default(""),
    referenceNumber: z.string().max(60).default(""),
    templateId: z.enum(TEMPLATE_IDS).default("modern"),
    accentColor: z.string().regex(hexColorRegex, "Invalid hex color").default("#2563EB"),
    businessSnapshot: businessSnapshotSchema,
    clientSnapshot: clientSnapshotSchema,
    gstMode: z.enum(GST_MODES).default("none"),
    overallDiscountType: z.enum(["percentage", "fixed"]).default("percentage"),
    overallDiscountValue: z.number().min(0).max(1_000_000_000).default(0),
    shippingAmount: z.number().min(0).max(1_000_000_000).default(0),
    amountPaid: z.number().min(0).max(1_000_000_000).default(0),
    notes: z.string().max(2000).default(""),
    terms: z.string().max(2000).default(""),
    paymentInstructions: z.string().max(2000).default(""),
    footerText: z.string().max(300).default(""),
    items: z.array(invoiceItemSchema).min(1, "At least one line item is required").max(200),
  })
  .refine((data) => data.dueDate >= data.issueDate, {
    message: "Due date must be on or after the issue date",
    path: ["dueDate"],
  });

export const clientSchema = z.object({
  name: z.string().trim().min(1, "Client name is required").max(120),
  company: z.string().max(120).default(""),
  email: z
    .string()
    .trim()
    .email("Invalid email address")
    .or(z.literal(""))
    .default(""),
  phone: z.string().max(40).default(""),
  billingAddress: z.string().max(400).default(""),
  taxId: z.string().max(80).default(""),
  stateCode: z.string().max(20).default(""),
  notes: z.string().max(1000).default(""),
});

export const businessProfileSchema = z.object({
  name: z.string().trim().min(1, "Business name is required").max(120),
  logoDataUrl: z
    .string()
    .nullable()
    .optional()
    .refine((v) => isSafeLogoDataUrl(v), {
      message: "Logo must be PNG, JPEG, or WebP under 1.5 MB",
    }),
  address: z.string().max(400).default(""),
  email: z.string().max(120).default(""),
  phone: z.string().max(40).default(""),
  website: z.string().max(160).default(""),
  taxId: z.string().max(80).default(""),
  gstEnabled: z.boolean().default(false),
  gstin: z.string().max(40).default(""),
  stateCode: z.string().max(20).default(""),
  defaultCurrency: z.enum(CURRENCY_CODES).default("USD"),
  defaultTaxRate: z.number().min(0).max(100).default(0),
  defaultPaymentTerms: z.string().max(60).default("Net 30"),
  invoicePrefix: z.string().trim().min(1).max(20).default("INV-"),
  nextInvoiceNumber: z.number().int().min(1).max(9_999_999).default(1001),
  paymentInstructions: z.string().max(2000).default(""),
  defaultNotes: z.string().max(2000).default(""),
  defaultTerms: z.string().max(2000).default(""),
});

export const appSettingsSchema = z.object({
  theme: z.enum(["light", "dark", "system"]).default("light"),
  defaultTemplate: z.enum(TEMPLATE_IDS).default("modern"),
  defaultAccentColor: z.string().regex(hexColorRegex).default("#2563EB"),
  pageSize: z.enum(["A4", "LETTER"]).default("A4"),
});

export const paymentSchema = z.object({
  amount: z.number().positive("Payment amount must be greater than 0").max(1_000_000_000),
  method: z.string().trim().min(1).max(60).default("Bank Transfer"),
  reference: z.string().max(100).default(""),
  paidAt: z.string().optional(),
  notes: z.string().max(500).default(""),
});

export const authRegisterSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(80),
  email: z.string().trim().email("Valid email required"),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
});

export const authLoginSchema = z.object({
  email: z.string().trim().email("Valid email required"),
  password: z.string().min(1, "Password is required"),
});
