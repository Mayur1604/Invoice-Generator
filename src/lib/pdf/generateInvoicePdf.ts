import {
  PDFDocument,
  PDFImage,
  PDFPage,
  PDFFont,
  StandardFonts,
  rgb,
} from "pdf-lib";
import type { InvoiceData, PageSize, TemplateId } from "@/types/invoice";
import { calculateInvoiceTotals } from "@/lib/calculations";
import { formatCurrencyForPdf, getCurrencyMeta } from "@/lib/currency";

interface RgbTuple {
  r: number;
  g: number;
  b: number;
}

function hexToRgb(hex: string): RgbTuple {
  const clean = hex.replace("#", "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return { r: 37 / 255, g: 99 / 255, b: 235 / 255 };
  }
  const num = parseInt(clean, 16);
  return {
    r: ((num >> 16) & 255) / 255,
    g: ((num >> 8) & 255) / 255,
    b: (num & 255) / 255,
  };
}

function toPdfColor(c: RgbTuple) {
  return rgb(c.r, c.g, c.b);
}

function toLightTint(c: RgbTuple, factor = 0.9) {
  return rgb(
    c.r + (1 - c.r) * factor,
    c.g + (1 - c.g) * factor,
    c.b + (1 - c.b) * factor
  );
}

/**
 * Sanitizes text for WinAnsi encoding in StandardFonts.
 */
function sanitizePdfText(text: string): string {
  return (text || "")
    .replace(/₹/g, "Rs. ")
    .replace(/€/g, "EUR ")
    .replace(/£/g, "GBP ")
    .replace(/¥/g, "JPY ")
    .replace(/[—–]/g, "-")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, " ");
}

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const clean = sanitizePdfText(text);
  const paragraphs = clean.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

async function embedLogo(
  pdfDoc: PDFDocument,
  dataUrl: string | null | undefined
): Promise<PDFImage | null> {
  if (!dataUrl) return null;
  try {
    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg);base64,(.+)$/);
    if (!match) return null;
    const bytes = Uint8Array.from(Buffer.from(match[2], "base64"));
    if (match[1] === "png") {
      return await pdfDoc.embedPng(bytes);
    }
    return await pdfDoc.embedJpg(bytes);
  } catch {
    return null;
  }
}

export async function generateInvoicePdf(
  invoice: InvoiceData,
  pageSize: PageSize = "A4"
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`Invoice ${invoice.invoiceNumber}`);
  pdfDoc.setAuthor(invoice.businessSnapshot.name || "InvoiceFlow");
  pdfDoc.setSubject(`Invoice ${invoice.invoiceNumber}`);

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontMono = await pdfDoc.embedFont(StandardFonts.Courier);

  const dims: [number, number] =
    pageSize === "LETTER" ? [612, 792] : [595.28, 841.89];
  const [pageWidth, pageHeight] = dims;

  const template: TemplateId = invoice.templateId || "modern";
  const accentTuple = hexToRgb(invoice.accentColor || "#2563EB");
  const accentColor = toPdfColor(accentTuple);
  const accentTint = toLightTint(accentTuple, 0.92);

  const slate900 = rgb(15 / 255, 23 / 255, 42 / 255);
  const slate600 = rgb(100 / 255, 116 / 255, 139 / 255);
  const slate200 = rgb(226 / 255, 232 / 255, 240 / 255);
  const slate50 = rgb(248 / 255, 250 / 255, 252 / 255);
  const white = rgb(1, 1, 1);

  const marginLeft = template === "creative" ? 54 : 44;
  const marginRight = 44;
  const contentWidth = pageWidth - marginLeft - marginRight;
  const bottomMargin = 62;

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

  const fmt = (n: number) => formatCurrencyForPdf(n, invoice.currency);
  const logoImage = await embedLogo(pdfDoc, invoice.businessSnapshot.logoDataUrl);

  const pages: PDFPage[] = [];
  let page = pdfDoc.addPage(dims);
  pages.push(page);
  let y = pageHeight - 44;

  const drawTemplateChrome = (p: PDFPage, isFirst: boolean) => {
    if (template === "modern") {
      p.drawRectangle({
        x: 0,
        y: pageHeight - 8,
        width: pageWidth,
        height: 8,
        color: accentColor,
      });
    } else if (template === "creative") {
      p.drawRectangle({
        x: 0,
        y: 0,
        width: 14,
        height: pageHeight,
        color: accentColor,
      });
    } else if (template === "corporate" && isFirst) {
      p.drawRectangle({
        x: 0,
        y: pageHeight - 108,
        width: pageWidth,
        height: 108,
        color: slate900,
      });
      p.drawRectangle({
        x: 0,
        y: pageHeight - 112,
        width: pageWidth,
        height: 4,
        color: accentColor,
      });
    }
  };

  drawTemplateChrome(page, true);

  // Header Section
  const isCorporate = template === "corporate";
  const headerTextColor = isCorporate ? white : slate900;
  const headerSubColor = isCorporate ? rgb(203 / 255, 213 / 255, 225 / 255) : slate600;

  let leftHeaderY = pageHeight - 42;
  if (logoImage) {
    const maxLogoH = 38;
    const maxLogoW = 120;
    const scale = Math.min(maxLogoW / logoImage.width, maxLogoH / logoImage.height);
    const drawW = logoImage.width * scale;
    const drawH = logoImage.height * scale;
    page.drawImage(logoImage, {
      x: marginLeft,
      y: leftHeaderY - drawH + 10,
      width: drawW,
      height: drawH,
    });
    leftHeaderY -= drawH + 8;
  }

  page.drawText(sanitizePdfText(invoice.businessSnapshot.name || "Business Name"), {
    x: marginLeft,
    y: leftHeaderY,
    size: 16,
    font: fontBold,
    color: headerTextColor,
  });
  leftHeaderY -= 15;

  const bizAddressLines = wrapText(
    invoice.businessSnapshot.address || "",
    fontRegular,
    8.5,
    240
  ).slice(0, 4);
  for (const line of bizAddressLines) {
    if (!line) continue;
    page.drawText(line, {
      x: marginLeft,
      y: leftHeaderY,
      size: 8.5,
      font: fontRegular,
      color: headerSubColor,
    });
    leftHeaderY -= 11;
  }

  const bizContact = [
    invoice.businessSnapshot.email,
    invoice.businessSnapshot.phone,
    invoice.businessSnapshot.website,
  ]
    .filter(Boolean)
    .join("  |  ");
  if (bizContact) {
    for (const line of wrapText(bizContact, fontRegular, 8, 250).slice(0, 2)) {
      page.drawText(line, {
        x: marginLeft,
        y: leftHeaderY,
        size: 8,
        font: fontRegular,
        color: headerSubColor,
      });
      leftHeaderY -= 10;
    }
  }

  if (invoice.businessSnapshot.gstin || invoice.businessSnapshot.taxId) {
    const taxLabel = invoice.businessSnapshot.gstin
      ? `GSTIN: ${invoice.businessSnapshot.gstin}`
      : `Tax ID: ${invoice.businessSnapshot.taxId}`;
    page.drawText(sanitizePdfText(taxLabel), {
      x: marginLeft,
      y: leftHeaderY,
      size: 8,
      font: fontMono,
      color: headerSubColor,
    });
    leftHeaderY -= 11;
  }

  // Right Header: INVOICE title & Number
  let rightHeaderY = pageHeight - 42;
  const titleText = "INVOICE";
  const titleWidth = fontBold.widthOfTextAtSize(titleText, 22);
  page.drawText(titleText, {
    x: pageWidth - marginRight - titleWidth,
    y: rightHeaderY,
    size: 22,
    font: fontBold,
    color: isCorporate ? white : template === "minimal" ? slate900 : accentColor,
  });
  rightHeaderY -= 18;

  const invNumText = `#${sanitizePdfText(invoice.invoiceNumber)}`;
  const invNumWidth = fontMono.widthOfTextAtSize(invNumText, 11);
  page.drawText(invNumText, {
    x: pageWidth - marginRight - invNumWidth,
    y: rightHeaderY,
    size: 11,
    font: fontMono,
    color: headerTextColor,
  });
  rightHeaderY -= 16;

  const statusText = invoice.status.toUpperCase();
  const statusWidth = fontBold.widthOfTextAtSize(statusText, 8.5);
  page.drawRectangle({
    x: pageWidth - marginRight - statusWidth - 14,
    y: rightHeaderY - 3,
    width: statusWidth + 14,
    height: 15,
    color: isCorporate ? accentColor : accentTint,
  });
  page.drawText(statusText, {
    x: pageWidth - marginRight - statusWidth - 7,
    y: rightHeaderY + 1,
    size: 8.5,
    font: fontBold,
    color: isCorporate ? white : accentColor,
  });
  rightHeaderY -= 18;

  y = Math.min(leftHeaderY, rightHeaderY, isCorporate ? pageHeight - 126 : pageHeight) - 14;

  // Divider
  if (!isCorporate) {
    page.drawLine({
      start: { x: marginLeft, y },
      end: { x: pageWidth - marginRight, y },
      thickness: 1,
      color: slate200,
    });
    y -= 18;
  }

  // Bill To + Invoice Metadata Block
  const metaStartY = y;
  let billToY = metaStartY;
  page.drawText("BILL TO", {
    x: marginLeft,
    y: billToY,
    size: 8,
    font: fontBold,
    color: slate600,
  });
  billToY -= 13;

  page.drawText(sanitizePdfText(invoice.clientSnapshot.name || "Client Name"), {
    x: marginLeft,
    y: billToY,
    size: 11,
    font: fontBold,
    color: slate900,
  });
  billToY -= 13;

  if (invoice.clientSnapshot.company) {
    page.drawText(sanitizePdfText(invoice.clientSnapshot.company), {
      x: marginLeft,
      y: billToY,
      size: 9.5,
      font: fontRegular,
      color: slate900,
    });
    billToY -= 12;
  }

  const clientAddrLines = wrapText(
    invoice.clientSnapshot.billingAddress || "",
    fontRegular,
    8.5,
    240
  ).slice(0, 4);
  for (const line of clientAddrLines) {
    if (!line) continue;
    page.drawText(line, {
      x: marginLeft,
      y: billToY,
      size: 8.5,
      font: fontRegular,
      color: slate600,
    });
    billToY -= 11;
  }

  if (invoice.clientSnapshot.email) {
    page.drawText(sanitizePdfText(invoice.clientSnapshot.email), {
      x: marginLeft,
      y: billToY,
      size: 8.5,
      font: fontRegular,
      color: slate600,
    });
    billToY -= 11;
  }
  if (invoice.clientSnapshot.taxId) {
    page.drawText(sanitizePdfText(`Tax ID: ${invoice.clientSnapshot.taxId}`), {
      x: marginLeft,
      y: billToY,
      size: 8,
      font: fontMono,
      color: slate600,
    });
    billToY -= 11;
  }

  // Right Meta Grid
  let metaRightY = metaStartY;
  const metaRows: Array<[string, string]> = [
    ["Issue Date", invoice.issueDate],
    ["Due Date", invoice.dueDate],
    ["Payment Terms", invoice.paymentTerms || "Net 30"],
    ["Currency", invoice.currency],
  ];
  if (invoice.poNumber) metaRows.push(["PO Number", invoice.poNumber]);
  if (invoice.referenceNumber) metaRows.push(["Reference", invoice.referenceNumber]);

  const labelX = pageWidth - marginRight - 190;
  for (const [k, v] of metaRows) {
    page.drawText(sanitizePdfText(k), {
      x: labelX,
      y: metaRightY,
      size: 8.5,
      font: fontRegular,
      color: slate600,
    });
    const valStr = sanitizePdfText(v);
    const valW = fontBold.widthOfTextAtSize(valStr, 8.5);
    page.drawText(valStr, {
      x: pageWidth - marginRight - valW,
      y: metaRightY,
      size: 8.5,
      font: fontBold,
      color: slate900,
    });
    metaRightY -= 14;
  }

  y = Math.min(billToY, metaRightY) - 18;

  // Table Columns
  const colItemX = marginLeft + 8;
  const colQtyRight = marginLeft + contentWidth * 0.56;
  const colPriceRight = marginLeft + contentWidth * 0.72;
  const colTaxRight = marginLeft + contentWidth * 0.83;
  const colTotalRight = pageWidth - marginRight - 8;
  const itemDescWidth = contentWidth * 0.44;

  const drawTableHeader = (p: PDFPage, startY: number): number => {
    const headerBg =
      template === "minimal"
        ? slate50
        : template === "professional"
        ? slate900
        : accentTint;
    const headerFg =
      template === "professional"
        ? white
        : template === "minimal"
        ? slate600
        : accentColor;

    p.drawRectangle({
      x: marginLeft,
      y: startY - 20,
      width: contentWidth,
      height: 22,
      color: headerBg,
    });

    p.drawText("ITEM & DESCRIPTION", {
      x: colItemX,
      y: startY - 13,
      size: 8,
      font: fontBold,
      color: headerFg,
    });
    const drawRightHdr = (txt: string, rightX: number) => {
      const w = fontBold.widthOfTextAtSize(txt, 8);
      p.drawText(txt, {
        x: rightX - w,
        y: startY - 13,
        size: 8,
        font: fontBold,
        color: headerFg,
      });
    };
    drawRightHdr("QTY", colQtyRight);
    drawRightHdr("RATE", colPriceRight);
    drawRightHdr("TAX", colTaxRight);
    drawRightHdr("AMOUNT", colTotalRight);

    return startY - 26;
  };

  const addNewPage = (withTableHeader: boolean) => {
    page = pdfDoc.addPage(dims);
    pages.push(page);
    drawTemplateChrome(page, false);
    y = pageHeight - 44;
    page.drawText(
      sanitizePdfText(
        `${invoice.businessSnapshot.name}  •  Invoice #${invoice.invoiceNumber} (Continued)`
      ),
      {
        x: marginLeft,
        y,
        size: 8.5,
        font: fontBold,
        color: slate600,
      }
    );
    y -= 14;
    page.drawLine({
      start: { x: marginLeft, y },
      end: { x: pageWidth - marginRight, y },
      thickness: 0.75,
      color: slate200,
    });
    y -= 14;
    if (withTableHeader) {
      y = drawTableHeader(page, y);
    }
  };

  y = drawTableHeader(page, y);

  // Render Items with multi-page support
  totals.items.forEach((item, index) => {
    const descLines = item.description
      ? wrapText(item.description, fontRegular, 8, itemDescWidth)
      : [];
    const rowHeight = Math.max(24, 16 + descLines.length * 10 + (item.discountPercent > 0 ? 10 : 0));

    if (y - rowHeight < bottomMargin) {
      addNewPage(true);
    }

    if (index % 2 === 1 && template !== "minimal") {
      page.drawRectangle({
        x: marginLeft,
        y: y - rowHeight + 6,
        width: contentWidth,
        height: rowHeight,
        color: slate50,
      });
    }

    page.drawText(sanitizePdfText(item.name), {
      x: colItemX,
      y: y - 10,
      size: 9.5,
      font: fontBold,
      color: slate900,
    });

    let itemTextY = y - 21;
    for (const dLine of descLines) {
      page.drawText(dLine, {
        x: colItemX,
        y: itemTextY,
        size: 8,
        font: fontRegular,
        color: slate600,
      });
      itemTextY -= 10;
    }

    if (item.discountPercent > 0) {
      page.drawText(`Discount: ${item.discountPercent}%`, {
        x: colItemX,
        y: itemTextY,
        size: 7.5,
        font: fontRegular,
        color: accentColor,
      });
    }

    const drawRightVal = (txt: string, rightX: number, bold = false) => {
      const f = bold ? fontBold : fontRegular;
      const w = f.widthOfTextAtSize(txt, 9);
      page.drawText(txt, {
        x: rightX - w,
        y: y - 10,
        size: 9,
        font: f,
        color: slate900,
      });
    };

    drawRightVal(String(item.quantity), colQtyRight);
    drawRightVal(fmt(item.unitPrice), colPriceRight);
    drawRightVal(`${item.taxRate}%`, colTaxRight);
    drawRightVal(fmt(item.lineTotal), colTotalRight, true);

    y -= rowHeight;
    page.drawLine({
      start: { x: marginLeft, y: y + 6 },
      end: { x: pageWidth - marginRight, y: y + 6 },
      thickness: 0.5,
      color: slate200,
    });
  });

  // Totals & Summary Section
  const summaryRows: Array<{ label: string; value: string; bold?: boolean; highlight?: boolean }> = [
    { label: "Subtotal", value: fmt(totals.subtotal) },
  ];
  if (totals.itemDiscountTotal > 0) {
    summaryRows.push({
      label: "Item Discounts",
      value: `-${fmt(totals.itemDiscountTotal)}`,
    });
  }
  if (totals.overallDiscountAmount > 0) {
    summaryRows.push({
      label:
        invoice.overallDiscountType === "percentage"
          ? `Discount (${invoice.overallDiscountValue}%)`
          : "Overall Discount",
      value: `-${fmt(totals.overallDiscountAmount)}`,
    });
  }
  if (invoice.gstMode === "intrastate" && totals.taxTotal > 0) {
    summaryRows.push({ label: "CGST", value: fmt(totals.cgstTotal) });
    summaryRows.push({ label: "SGST", value: fmt(totals.sgstTotal) });
  } else if (invoice.gstMode === "interstate" && totals.taxTotal > 0) {
    summaryRows.push({ label: "IGST", value: fmt(totals.igstTotal) });
  } else if (totals.taxTotal > 0) {
    summaryRows.push({ label: "Tax", value: fmt(totals.taxTotal) });
  }
  if (invoice.shippingAmount > 0) {
    summaryRows.push({ label: "Shipping", value: fmt(invoice.shippingAmount) });
  }
  summaryRows.push({ label: "Total", value: fmt(totals.total), bold: true });
  if (totals.amountPaid > 0) {
    summaryRows.push({ label: "Amount Paid", value: `-${fmt(totals.amountPaid)}` });
  }
  summaryRows.push({
    label: "Balance Due",
    value: fmt(totals.balanceDue),
    bold: true,
    highlight: true,
  });

  const notesLines = invoice.notes
    ? wrapText(invoice.notes, fontRegular, 8.5, contentWidth * 0.48)
    : [];
  const paymentLines = invoice.paymentInstructions
    ? wrapText(invoice.paymentInstructions, fontRegular, 8, contentWidth * 0.48)
    : [];
  const termsLines = invoice.terms
    ? wrapText(invoice.terms, fontRegular, 8, contentWidth)
    : [];

  const summaryHeight = summaryRows.length * 16 + 24;
  const leftNotesHeight =
    (paymentLines.length > 0 ? 16 + paymentLines.length * 11 : 0) +
    (notesLines.length > 0 ? 18 + notesLines.length * 11 : 0);
  const termsHeight = termsLines.length > 0 ? 22 + termsLines.length * 10 : 0;
  const blockHeight = Math.max(summaryHeight, leftNotesHeight) + termsHeight + 24;

  if (y - blockHeight < bottomMargin) {
    addNewPage(false);
  }

  y -= 14;
  const blockTopY = y;

  // Left side: Payment Instructions & Notes
  let leftY = blockTopY;
  if (paymentLines.length > 0) {
    page.drawText("PAYMENT INSTRUCTIONS", {
      x: marginLeft,
      y: leftY,
      size: 8,
      font: fontBold,
      color: slate600,
    });
    leftY -= 12;
    for (const line of paymentLines) {
      page.drawText(line, {
        x: marginLeft,
        y: leftY,
        size: 8,
        font: fontRegular,
        color: slate900,
      });
      leftY -= 11;
    }
    leftY -= 8;
  }

  if (notesLines.length > 0) {
    page.drawText("NOTES", {
      x: marginLeft,
      y: leftY,
      size: 8,
      font: fontBold,
      color: slate600,
    });
    leftY -= 12;
    for (const line of notesLines) {
      page.drawText(line, {
        x: marginLeft,
        y: leftY,
        size: 8.5,
        font: fontRegular,
        color: slate600,
      });
      leftY -= 11;
    }
  }

  // Right side: Totals Box
  let rightY = blockTopY;
  const boxWidth = 220;
  const boxLeft = pageWidth - marginRight - boxWidth;

  for (const row of summaryRows) {
    if (row.highlight) {
      page.drawRectangle({
        x: boxLeft - 6,
        y: rightY - 6,
        width: boxWidth + 12,
        height: 22,
        color: accentTint,
      });
    }
    const f = row.bold ? fontBold : fontRegular;
    const sz = row.highlight ? 10.5 : 9;
    const col = row.highlight ? accentColor : slate900;

    page.drawText(sanitizePdfText(row.label), {
      x: boxLeft,
      y: rightY,
      size: sz,
      font: f,
      color: row.highlight ? accentColor : slate600,
    });
    const vw = f.widthOfTextAtSize(row.value, sz);
    page.drawText(row.value, {
      x: pageWidth - marginRight - vw,
      y: rightY,
      size: sz,
      font: f,
      color: col,
    });
    rightY -= row.highlight ? 22 : 16;
  }

  y = Math.min(leftY, rightY) - 18;

  if (termsLines.length > 0) {
    page.drawLine({
      start: { x: marginLeft, y: y + 8 },
      end: { x: pageWidth - marginRight, y: y + 8 },
      thickness: 0.5,
      color: slate200,
    });
    page.drawText("TERMS & CONDITIONS", {
      x: marginLeft,
      y: y - 4,
      size: 7.5,
      font: fontBold,
      color: slate600,
    });
    y -= 15;
    for (const line of termsLines) {
      page.drawText(line, {
        x: marginLeft,
        y,
        size: 8,
        font: fontRegular,
        color: slate600,
      });
      y -= 10;
    }
  }

  // Page numbers & footer on every page
  const totalPages = pages.length;
  pages.forEach((p, idx) => {
    const footerLeft = sanitizePdfText(
      invoice.footerText || invoice.businessSnapshot.name || "InvoiceFlow"
    );
    p.drawText(footerLeft, {
      x: marginLeft,
      y: 26,
      size: 7.5,
      font: fontRegular,
      color: slate600,
    });
    const pageStr = `Page ${idx + 1} of ${totalPages}`;
    const pw = fontRegular.widthOfTextAtSize(pageStr, 7.5);
    p.drawText(pageStr, {
      x: pageWidth - marginRight - pw,
      y: 26,
      size: 7.5,
      font: fontRegular,
      color: slate600,
    });
  });

  return pdfDoc.save();
}
