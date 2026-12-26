"use client";

import React, { Suspense, use, useEffect, useState } from "react";
import Link from "next/link";
import { AppShell } from "@/components/AppShell";
import { InvoiceEditor } from "@/components/invoice/InvoiceEditor";
import type { ClientRecord, InvoiceData } from "@/types/invoice";

function EditInvoiceContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [invoice, setInvoice] = useState<InvoiceData | null>(null);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    Promise.all([fetch(`/api/invoices/${id}`), fetch("/api/clients")])
      .then(async ([invRes, cliRes]) => {
        if (invRes.status === 404) {
          setNotFound(true);
          return;
        }
        const invData = await invRes.json();
        const cliData = await cliRes.json();
        setInvoice(invData.invoice);
        setClients(cliData.clients || []);
      })
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <div className="p-8 space-y-4">
        <div className="h-10 w-64 rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse" />
        <div className="h-[600px] rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
      </div>
    );
  }

  if (notFound || !invoice) {
    return (
      <div className="p-12 text-center space-y-4">
        <h1 className="font-heading text-xl font-bold">Invoice not found</h1>
        <p className="text-sm text-slate-500">
          This invoice may have been deleted or belongs to another workspace.
        </p>
        <Link
          href="/invoices"
          className="inline-flex px-4 py-2 rounded-lg bg-[#2563EB] text-white text-sm font-medium"
        >
          Back to Invoices
        </Link>
      </div>
    );
  }

  return (
    <InvoiceEditor initialInvoice={invoice} clients={clients} mode="edit" />
  );
}

export default function EditInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <AppShell>
      <Suspense
        fallback={
          <div className="p-8 space-y-4">
            <div className="h-10 w-64 rounded-lg bg-slate-200 dark:bg-slate-800 animate-pulse" />
            <div className="h-[600px] rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />
          </div>
        }
      >
        <EditInvoiceContent params={params} />
      </Suspense>
    </AppShell>
  );
}
