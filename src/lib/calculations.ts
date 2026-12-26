import type {
  CalculatedInvoiceItem,
  DiscountType,
  GstMode,
  InvoiceItemInput,
  InvoiceStatus,
  InvoiceTotals,
} from "@/types/invoice";

/**
 * Rounds a floating point monetary value to the requested decimal places
 * using half-away-from-zero to avoid binary floating point drift.
 */
export function roundMoney(value: number, decimals: number = 2): number {
  if (!Number.isFinite(value)) return 0;
  const factor = Math.pow(10, decimals);
  return Math.round((value + Number.EPSILON * Math.sign(value)) * factor) / factor;
}

export interface CalculateTotalsInput {
  items: InvoiceItemInput[];
  overallDiscountType: DiscountType;
  overallDiscountValue: number;
  shippingAmount: number;
  amountPaid: number;
  gstMode: GstMode;
  decimals?: number;
}

export function calculateInvoiceTotals(input: CalculateTotalsInput): InvoiceTotals {
  const decimals = input.decimals ?? 2;

  const calculatedItems: CalculatedInvoiceItem[] = input.items.map((item, idx) => {
    const qty = Math.max(0, Number.isFinite(item.quantity) ? item.quantity : 0);
    const price = Math.max(0, Number.isFinite(item.unitPrice) ? item.unitPrice : 0);
    const discountPct = Math.min(
      100,
      Math.max(0, Number.isFinite(item.discountPercent) ? item.discountPercent : 0)
    );
    const taxRate = Math.min(
      100,
      Math.max(0, Number.isFinite(item.taxRate) ? item.taxRate : 0)
    );

    const lineSubtotal = roundMoney(qty * price, decimals);
    const lineDiscount = roundMoney(lineSubtotal * (discountPct / 100), decimals);
    const taxableBase = roundMoney(lineSubtotal - lineDiscount, decimals);
    const lineTax = roundMoney(taxableBase * (taxRate / 100), decimals);
    const lineTotal = roundMoney(taxableBase + lineTax, decimals);

    return {
      ...item,
      sortOrder: item.sortOrder ?? idx,
      quantity: qty,
      unitPrice: price,
      discountPercent: discountPct,
      taxRate,
      lineSubtotal,
      lineDiscount,
      lineTax,
      lineTotal,
    };
  });

  const subtotal = roundMoney(
    calculatedItems.reduce((sum, it) => sum + it.lineSubtotal, 0),
    decimals
  );
  const itemDiscountTotal = roundMoney(
    calculatedItems.reduce((sum, it) => sum + it.lineDiscount, 0),
    decimals
  );
  const netAfterItemDiscount = roundMoney(subtotal - itemDiscountTotal, decimals);

  const rawDiscountVal = Math.max(
    0,
    Number.isFinite(input.overallDiscountValue) ? input.overallDiscountValue : 0
  );
  let overallDiscountAmount = 0;
  if (input.overallDiscountType === "percentage") {
    const pct = Math.min(100, rawDiscountVal);
    overallDiscountAmount = roundMoney(netAfterItemDiscount * (pct / 100), decimals);
  } else {
    overallDiscountAmount = roundMoney(
      Math.min(netAfterItemDiscount, rawDiscountVal),
      decimals
    );
  }

  const rawTaxSum = calculatedItems.reduce((sum, it) => sum + it.lineTax, 0);
  const discountRatio =
    netAfterItemDiscount > 0
      ? Math.max(0, (netAfterItemDiscount - overallDiscountAmount) / netAfterItemDiscount)
      : 1;
  const taxTotal = roundMoney(rawTaxSum * discountRatio, decimals);

  let cgstTotal = 0;
  let sgstTotal = 0;
  let igstTotal = 0;

  if (input.gstMode === "intrastate" && taxTotal > 0) {
    cgstTotal = roundMoney(taxTotal / 2, decimals);
    sgstTotal = roundMoney(taxTotal - cgstTotal, decimals);
  } else if (input.gstMode === "interstate" && taxTotal > 0) {
    igstTotal = taxTotal;
  }

  const shipping = roundMoney(
    Math.max(0, Number.isFinite(input.shippingAmount) ? input.shippingAmount : 0),
    decimals
  );

  const total = roundMoney(
    Math.max(0, netAfterItemDiscount - overallDiscountAmount + taxTotal + shipping),
    decimals
  );

  const amountPaid = roundMoney(
    Math.max(0, Number.isFinite(input.amountPaid) ? input.amountPaid : 0),
    decimals
  );
  const balanceDue = roundMoney(Math.max(0, total - amountPaid), decimals);

  return {
    items: calculatedItems,
    subtotal,
    itemDiscountTotal,
    overallDiscountAmount,
    taxTotal,
    cgstTotal,
    sgstTotal,
    igstTotal,
    total,
    amountPaid,
    balanceDue,
  };
}

/**
 * Computes effective invoice status based on dueDate and balanceDue.
 */
export function resolveInvoiceStatus(
  explicitStatus: InvoiceStatus,
  dueDateStr: string | Date,
  balanceDue: number,
  amountPaid: number,
  total: number,
  now: Date = new Date()
): InvoiceStatus {
  if (total > 0 && balanceDue <= 0) {
    return "PAID";
  }
  if (explicitStatus === "PAID" && balanceDue <= 0) {
    return "PAID";
  }
  if (explicitStatus === "DRAFT") {
    return "DRAFT";
  }
  if (amountPaid > 0 && balanceDue > 0) {
    const due = new Date(dueDateStr);
    if (!Number.isNaN(due.getTime()) && endOfDay(due) < now) {
      return "OVERDUE";
    }
    return "PARTIAL";
  }
  const due = new Date(dueDateStr);
  if (!Number.isNaN(due.getTime()) && endOfDay(due) < now && balanceDue > 0) {
    return "OVERDUE";
  }
  return explicitStatus === "OVERDUE" ? "OVERDUE" : "SENT";
}

function endOfDay(d: Date): Date {
  const copy = new Date(d);
  copy.setHours(23, 59, 59, 999);
  return copy;
}
