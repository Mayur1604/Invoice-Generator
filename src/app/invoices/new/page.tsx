"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { InvoiceEditor } from "@/components/invoice/InvoiceEditor";
import type {
  AppSettingsData,
  BusinessProfileData,
  ClientRecord,
  InvoiceData,
} from "@/types/invoice";

function NewInvoiceContent() {
  const searchParams = useSearchParams();
  const preselectClientId = searchParams.get("clientId");

  const [initialInvoice, setInitialInvoice] = useState<InvoiceData | null>(null);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      fetch("/api/settings").then((r) => r.json()),
      fetch("/api/clients").then((r) => r.json()),
    ])
      .then(([settingsRes, clientsRes]) => {
        const profile: BusinessProfileData = settingsRes.businessProfile;
        const appSettings: AppSettingsData = settingsRes.appSettings;
        const clientList: ClientRecord[] = clientsRes.clients || [];
        setClients(clientList);

        const today = new Date().toISOString().slice(0, 10);
        const due = new Date();
        due.setDate(due.getDate() + 30);
        const dueStr = due.toISOString().slice(0, 10);

        const selectedClient = preselectClientId
          ? clientList.find((c) => c.id === preselectClientId)
          : undefined;

        setInitialInvoice({
          clientId: selectedClient?.id ?? null,
          invoiceNumber: `${profile.invoicePrefix || "INV-"}${profile.nextInvoiceNumber || 1001}`,
          status: "DRAFT",
          issueDate: today,
          dueDate: dueStr,
          paymentTerms: profile.defaultPaymentTerms || "Net 30",
          currency: profile.defaultCurrency || "USD",
          poNumber: "",
          referenceNumber: "",
          templateId: appSettings?.defaultTemplate || "modern",
          accentColor: appSettings?.defaultAccentColor || "#2563EB",
          businessSnapshot: {
            name: profile.name || "My Business",
            logoDataUrl: profile.logoDataUrl ?? null,
            address: profile.address || "",
            email: profile.email || "",
            phone: profile.phone || "",
            website: profile.website || "",
            taxId: profile.taxId || "",
            gstEnabled: profile.gstEnabled || false,
            gstin: profile.gstin || "",
            stateCode: profile.stateCode || "",
          },
          clientSnapshot: selectedClient
            ? {
                name: selectedClient.name,
                company: selectedClient.company,
                email: selectedClient.email,
                phone: selectedClient.phone,
                billingAddress: selectedClient.billingAddress,
                taxId: selectedClient.taxId,
                stateCode: selectedClient.stateCode,
              }
            : {
                name: "",
                company: "",
                email: "",
                phone: "",
                billingAddress: "",
                taxId: "",
                stateCode: "",
              },
          gstMode: profile.gstEnabled ? "intrastate" : "none",
          overallDiscountType: "percentage",
          overallDiscountValue: 0,
          shippingAmount: 0,
          amountPaid: 0,
          notes: profile.defaultNotes || "",
          terms: profile.defaultTerms || "",
          paymentInstructions: profile.paymentInstructions || "",
          footerText: "",
          items: [
            {
              name: "",
              description: "",
              quantity: 1,
              unitPrice: 0,
              discountPercent: 0,
              taxRate: profile.defaultTaxRate ?? 0,
            },
          ],
        });
      })
      .finally(() => setLoading(false));
  }, [preselectClientId]);

  if (loading || !initialInvoice) {
    return (
      <div className="p-8 space-y-4">
        <div className="h-10 w-64 rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="h-[600px] rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      </div>
    );
  }

  return (
    <InvoiceEditor
      initialInvoice={initialInvoice}
      clients={clients}
      mode="create"
    />
  );
}

export default function NewInvoicePage() {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="p-8">
            <div className="h-10 w-64 rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse" />
          </div>
        }
      >
        <NewInvoiceContent />
      </Suspense>
    </AppShell>
  );
}
