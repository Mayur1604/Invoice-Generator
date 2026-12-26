"use client";

import React, { useEffect, useState } from "react";
import { Save, Upload } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useAppTheme } from "@/components/ThemeProvider";
import { SUPPORTED_CURRENCIES } from "@/lib/currency";
import { TEMPLATE_IDS } from "@/lib/validation";
import type {
  AppSettingsData,
  BusinessProfileData,
  CurrencyCode,
  PageSize,
  TemplateId,
} from "@/types/invoice";

export default function SettingsPage() {
  const { setTheme, notify } = useAppTheme();

  const [profile, setProfile] = useState<BusinessProfileData | null>(null);
  const [settings, setSettings] = useState<AppSettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        setProfile(d.businessProfile);
        setSettings(d.appSettings);
      })
      .catch(() => notify("Failed to load settings", "error"))
      .finally(() => setLoading(false));
  }, [notify]);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      notify("Logo must be PNG, JPEG, or WebP", "error");
      return;
    }
    if (file.size > 1_500_000) {
      notify("Logo must be under 1.5 MB", "error");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setProfile({
        ...profile,
        logoDataUrl: typeof reader.result === "string" ? reader.result : null,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !settings) return;
    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessProfile: profile, appSettings: settings }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Failed to save settings", "error");
        return;
      }
      if (settings.theme === "light" || settings.theme === "dark") {
        setTheme(settings.theme);
      }
      notify("Settings saved", "success");
    } catch {
      notify("Network error while saving", "error");
    } finally {
      setSaving(false);
    }
  };

  const inputClass =
    "w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]";
  const labelClass =
    "block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1";

  return (
    <AppShell>
      <div className="p-6 lg:p-8 max-w-4xl mx-auto space-y-6">
        <div>
          <h1 className="font-heading text-2xl font-bold tracking-tight">
            Settings
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Configure your business profile, GST & tax defaults, invoice numbering, and PDF preferences.
          </p>
        </div>

        {loading || !profile || !settings ? (
          <div className="h-96 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 animate-pulse" />
        ) : (
          <form onSubmit={handleSave} className="space-y-6">
            {/* Business Profile */}
            <section className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-heading text-base font-semibold">
                  Business Profile
                </h2>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                  <Upload className="w-3.5 h-3.5" />
                  Upload Logo
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleLogoUpload}
                    className="hidden"
                  />
                </label>
              </div>
              {profile.logoDataUrl && (
                <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <img
                    src={profile.logoDataUrl}
                    alt="Business logo"
                    className="h-10 w-auto object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => setProfile({ ...profile, logoDataUrl: null })}
                    className="text-xs text-red-600 hover:underline ml-auto"
                  >
                    Remove Logo
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className={labelClass}>Business Name *</label>
                  <input
                    type="text"
                    required
                    value={profile.name}
                    onChange={(e) =>
                      setProfile({ ...profile, name: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Email</label>
                  <input
                    type="email"
                    value={profile.email}
                    onChange={(e) =>
                      setProfile({ ...profile, email: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Phone</label>
                  <input
                    type="text"
                    value={profile.phone}
                    onChange={(e) =>
                      setProfile({ ...profile, phone: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Website</label>
                  <input
                    type="text"
                    value={profile.website}
                    onChange={(e) =>
                      setProfile({ ...profile, website: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Tax Registration / EIN</label>
                  <input
                    type="text"
                    value={profile.taxId}
                    onChange={(e) =>
                      setProfile({ ...profile, taxId: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelClass}>Business Address</label>
                  <textarea
                    rows={2}
                    value={profile.address}
                    onChange={(e) =>
                      setProfile({ ...profile, address: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
              </div>
            </section>

            {/* Invoicing & GST Defaults */}
            <section className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
              <h2 className="font-heading text-base font-semibold">
                Invoicing, Tax & Indian GST
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={labelClass}>Default Currency</label>
                  <select
                    value={profile.defaultCurrency}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        defaultCurrency: e.target.value as CurrencyCode,
                      })
                    }
                    className={inputClass}
                  >
                    {SUPPORTED_CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} — {c.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Default Tax Rate (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="any"
                    value={profile.defaultTaxRate}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        defaultTaxRate: parseFloat(e.target.value) || 0,
                      })
                    }
                    className={`${inputClass} font-mono-num`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Invoice Number Prefix</label>
                  <input
                    type="text"
                    value={profile.invoicePrefix}
                    onChange={(e) =>
                      setProfile({ ...profile, invoicePrefix: e.target.value })
                    }
                    className={`${inputClass} font-mono-num`}
                  />
                </div>
                <div>
                  <label className={labelClass}>Next Invoice Number</label>
                  <input
                    type="number"
                    min={1}
                    value={profile.nextInvoiceNumber}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        nextInvoiceNumber: parseInt(e.target.value, 10) || 1,
                      })
                    }
                    className={`${inputClass} font-mono-num`}
                  />
                </div>
                <div className="sm:col-span-2 flex items-center gap-2.5 pt-1">
                  <input
                    id="gstEnabled"
                    type="checkbox"
                    checked={profile.gstEnabled}
                    onChange={(e) =>
                      setProfile({ ...profile, gstEnabled: e.target.checked })
                    }
                    className="rounded border-slate-300 text-[#2563EB]"
                  />
                  <label htmlFor="gstEnabled" className="text-sm font-medium">
                    Enable Indian GST fields by default (CGST / SGST / IGST)
                  </label>
                </div>
                {profile.gstEnabled && (
                  <>
                    <div>
                      <label className={labelClass}>GSTIN</label>
                      <input
                        type="text"
                        placeholder="e.g. 29AABCU9603R1ZM"
                        value={profile.gstin}
                        onChange={(e) =>
                          setProfile({ ...profile, gstin: e.target.value })
                        }
                        className={`${inputClass} font-mono-num`}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>State Code</label>
                      <input
                        type="text"
                        placeholder="e.g. 29"
                        value={profile.stateCode}
                        onChange={(e) =>
                          setProfile({ ...profile, stateCode: e.target.value })
                        }
                        className={`${inputClass} font-mono-num`}
                      />
                    </div>
                  </>
                )}
                <div className="sm:col-span-2">
                  <label className={labelClass}>Default Payment Instructions</label>
                  <textarea
                    rows={2}
                    value={profile.paymentInstructions}
                    onChange={(e) =>
                      setProfile({
                        ...profile,
                        paymentInstructions: e.target.value,
                      })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Default Notes</label>
                  <textarea
                    rows={2}
                    value={profile.defaultNotes}
                    onChange={(e) =>
                      setProfile({ ...profile, defaultNotes: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Default Terms</label>
                  <textarea
                    rows={2}
                    value={profile.defaultTerms}
                    onChange={(e) =>
                      setProfile({ ...profile, defaultTerms: e.target.value })
                    }
                    className={inputClass}
                  />
                </div>
              </div>
            </section>

            {/* Appearance & PDF */}
            <section className="p-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-4">
              <h2 className="font-heading text-base font-semibold">
                Appearance & PDF Preferences
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className={labelClass}>Theme</label>
                  <select
                    value={settings.theme}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        theme: e.target.value as "light" | "dark" | "system",
                      })
                    }
                    className={inputClass}
                  >
                    <option value="light">Light</option>
                    <option value="dark">Dark</option>
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Default Template</label>
                  <select
                    value={settings.defaultTemplate}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        defaultTemplate: e.target.value as TemplateId,
                      })
                    }
                    className={inputClass}
                  >
                    {TEMPLATE_IDS.map((t) => (
                      <option key={t} value={t}>
                        {t.charAt(0).toUpperCase() + t.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>PDF Page Size</label>
                  <select
                    value={settings.pageSize}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        pageSize: e.target.value as PageSize,
                      })
                    }
                    className={inputClass}
                  >
                    <option value="A4">A4 (210 × 297 mm)</option>
                    <option value="LETTER">US Letter (8.5 × 11 in)</option>
                  </select>
                </div>
              </div>
            </section>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium transition-colors duration-150 disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {saving ? "Saving..." : "Save Settings"}
              </button>
            </div>
          </form>
        )}
      </div>
    </AppShell>
  );
}
