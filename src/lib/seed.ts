import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { calculateInvoiceTotals } from "@/lib/calculations";

export async function ensureDemoWorkspace() {
  const existing = await prisma.user.findUnique({
    where: { email: "demo@invoiceflow.app" },
  });
  if (existing) return existing;

  const passwordHash = await bcrypt.hash("DemoPass123!", 10);

  const user = await prisma.user.create({
    data: {
      email: "demo@invoiceflow.app",
      name: "Alex Morgan",
      passwordHash,
      businessProfile: {
        create: {
          name: "Northstar Digital Studio",
          address: "420 Market Street, Suite 500\nSan Francisco, CA 94105",
          email: "billing@northstardigital.co",
          phone: "+1 (415) 555-0192",
          website: "https://northstardigital.co",
          taxId: "EIN 84-2910482",
          gstEnabled: false,
          gstin: "",
          stateCode: "CA",
          defaultCurrency: "USD",
          defaultTaxRate: 8.5,
          defaultPaymentTerms: "Net 30",
          invoicePrefix: "INV-",
          nextInvoiceNumber: 1006,
          paymentInstructions:
            "ACH / Wire Transfer:\nBank: Mercury Business Banking\nRouting: 021000021 | Account: 9840128391\nReference: Please include Invoice #",
          defaultNotes: "Thank you for partnering with Northstar Digital Studio.",
          defaultTerms:
            "Payment is due within 30 days of issue date. Late payments may incur a 1.5% monthly fee.",
        },
      },
      appSettings: {
        create: {
          theme: "light",
          defaultTemplate: "modern",
          defaultAccentColor: "#2563EB",
          pageSize: "A4",
        },
      },
    },
  });

  const client1 = await prisma.client.create({
    data: {
      userId: user.id,
      name: "Elena Rostova",
      company: "Vanguard Logistics Inc.",
      email: "ap@vanguardlogistics.io",
      phone: "+1 (312) 555-0148",
      billingAddress: "233 S Wacker Dr, Floor 24\nChicago, IL 60606",
      taxId: "US-92-4810291",
      stateCode: "IL",
      notes: "Preferred Net 30 enterprise billing cycle.",
    },
  });

  const client2 = await prisma.client.create({
    data: {
      userId: user.id,
      name: "Arjun Mehta",
      company: "Kinetix Cloud Pvt. Ltd.",
      email: "finance@kinetixcloud.in",
      phone: "+91 80 4120 9988",
      billingAddress: "12th Main, Indiranagar\nBengaluru, KA 560038",
      taxId: "29AABCK4821M1Z5",
      stateCode: "29",
      notes: "GST registered client in Karnataka.",
    },
  });

  const client3 = await prisma.client.create({
    data: {
      userId: user.id,
      name: "Claire Dubois",
      company: "Atelier Lumiere",
      email: "claire@atelierlumiere.fr",
      phone: "+33 1 42 68 55 00",
      billingAddress: "18 Rue de Rivoli\n75004 Paris, France",
      taxId: "FR82491029384",
      stateCode: "",
    },
  });

  const businessSnap = JSON.stringify({
    name: "Northstar Digital Studio",
    logoDataUrl: null,
    address: "420 Market Street, Suite 500\nSan Francisco, CA 94105",
    email: "billing@northstardigital.co",
    phone: "+1 (415) 555-0192",
    website: "https://northstardigital.co",
    taxId: "EIN 84-2910482",
    gstEnabled: false,
    gstin: "",
    stateCode: "CA",
  });

  const today = new Date();
  const daysOffset = (n: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() + n);
    return d;
  };

  const sampleInvoices = [
    {
      client: client1,
      invoiceNumber: "INV-1001",
      status: "PAID",
      issueDate: daysOffset(-42),
      dueDate: daysOffset(-12),
      paymentTerms: "Net 30",
      currency: "USD",
      templateId: "modern",
      accentColor: "#2563EB",
      gstMode: "none" as const,
      amountPaid: 6510,
      paidAt: daysOffset(-14),
      sentAt: daysOffset(-42),
      items: [
        {
          name: "Product Design System",
          description: "Figma component library & token architecture",
          quantity: 1,
          unitPrice: 4500,
          discountPercent: 0,
          taxRate: 8.5,
        },
        {
          name: "Frontend Architecture Sprint",
          description: "Next.js App Router & TypeScript implementation",
          quantity: 15,
          unitPrice: 100,
          discountPercent: 0,
          taxRate: 8.5,
        },
      ],
    },
    {
      client: client3,
      invoiceNumber: "INV-1002",
      status: "PAID",
      issueDate: daysOffset(-28),
      dueDate: daysOffset(-14),
      paymentTerms: "Net 14",
      currency: "USD",
      templateId: "minimal",
      accentColor: "#0F172A",
      gstMode: "none" as const,
      amountPaid: 3200,
      paidAt: daysOffset(-15),
      sentAt: daysOffset(-28),
      items: [
        {
          name: "Brand Identity & Web Refresh",
          description: "Typography, color tokens, and responsive landing page",
          quantity: 1,
          unitPrice: 3200,
          discountPercent: 0,
          taxRate: 0,
        },
      ],
    },
    {
      client: client1,
      invoiceNumber: "INV-1003",
      status: "OVERDUE",
      issueDate: daysOffset(-38),
      dueDate: daysOffset(-8),
      paymentTerms: "Net 30",
      currency: "USD",
      templateId: "corporate",
      accentColor: "#1E40AF",
      gstMode: "none" as const,
      amountPaid: 0,
      sentAt: daysOffset(-38),
      items: [
        {
          name: "Cloud Analytics Dashboard",
          description: "Real-time telemetry widgets and API integration",
          quantity: 24,
          unitPrice: 125,
          discountPercent: 10,
          taxRate: 8.5,
        },
      ],
    },
    {
      client: client2,
      invoiceNumber: "INV-1004",
      status: "SENT",
      issueDate: daysOffset(-5),
      dueDate: daysOffset(25),
      paymentTerms: "Net 30",
      currency: "INR",
      templateId: "professional",
      accentColor: "#2563EB",
      gstMode: "intrastate" as const,
      amountPaid: 0,
      sentAt: daysOffset(-5),
      items: [
        {
          name: "SaaS Billing Module Audit",
          description: "Security review, GST compliance, and PDF engine",
          quantity: 1,
          unitPrice: 85000,
          discountPercent: 0,
          taxRate: 18,
        },
      ],
    },
    {
      client: client3,
      invoiceNumber: "INV-1005",
      status: "DRAFT",
      issueDate: daysOffset(0),
      dueDate: daysOffset(30),
      paymentTerms: "Net 30",
      currency: "USD",
      templateId: "creative",
      accentColor: "#7C3AED",
      gstMode: "none" as const,
      amountPaid: 0,
      items: [
        {
          name: "Q1 Retainer — UX Advisory",
          description: "Weekly design critiques and prototype reviews",
          quantity: 4,
          unitPrice: 650,
          discountPercent: 0,
          taxRate: 0,
        },
      ],
    },
  ];

  for (const inv of sampleInvoices) {
    const calc = calculateInvoiceTotals({
      items: inv.items,
      overallDiscountType: "percentage",
      overallDiscountValue: 0,
      shippingAmount: 0,
      amountPaid: inv.amountPaid,
      gstMode: inv.gstMode,
    });

    const created = await prisma.invoice.create({
      data: {
        userId: user.id,
        clientId: inv.client.id,
        invoiceNumber: inv.invoiceNumber,
        status: inv.status,
        issueDate: inv.issueDate,
        dueDate: inv.dueDate,
        paymentTerms: inv.paymentTerms,
        currency: inv.currency,
        templateId: inv.templateId,
        accentColor: inv.accentColor,
        businessSnapshot: businessSnap,
        clientSnapshot: JSON.stringify({
          name: inv.client.name,
          company: inv.client.company,
          email: inv.client.email,
          phone: inv.client.phone,
          billingAddress: inv.client.billingAddress,
          taxId: inv.client.taxId,
          stateCode: inv.client.stateCode,
        }),
        gstMode: inv.gstMode,
        subtotal: calc.subtotal,
        itemDiscountTotal: calc.itemDiscountTotal,
        overallDiscountAmount: calc.overallDiscountAmount,
        taxTotal: calc.taxTotal,
        cgstTotal: calc.cgstTotal,
        sgstTotal: calc.sgstTotal,
        igstTotal: calc.igstTotal,
        total: calc.total,
        amountPaid: calc.amountPaid,
        balanceDue: calc.balanceDue,
        notes: "Thank you for partnering with Northstar Digital Studio.",
        terms: "Payment is due within the specified terms.",
        paymentInstructions:
          "ACH / Wire Transfer: Mercury Bank • Routing 021000021 • Account 9840128391",
        sentAt: inv.sentAt ?? null,
        paidAt: inv.paidAt ?? null,
        items: {
          create: calc.items.map((it, idx) => ({
            sortOrder: idx,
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
          })),
        },
      },
    });

    await prisma.activityLog.create({
      data: {
        userId: user.id,
        invoiceId: created.id,
        action: inv.status === "PAID" ? "INVOICE_PAID" : "INVOICE_CREATED",
        description: `${inv.invoiceNumber} for ${inv.client.company || inv.client.name} (${inv.status})`,
      },
    });
  }

  return user;
}
