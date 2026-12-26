# InvoiceFlow — Scalable Interactive Invoice Generator

InvoiceFlow is a full-stack SaaS invoice generation, customization, client management, and multi-page PDF export application built with **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS v4**, **Prisma ORM (SQLite)**, **Zod**, and **`pdf-lib`**.

## Key Features

- **Real-Time Split-Screen Invoice Editor**: Form editor on the left, live document preview on the right, with a responsive `Edit` / `Preview` toggle on mobile and tablet.
- **5 Distinct Invoice Templates**: `Minimal`, `Modern`, `Corporate`, `Creative`, and `Professional` with customizable accent colors and business logo upload.
- **Accurate Financial & Tax Engine**: Supports line-item discounts, overall percentage/fixed discounts, per-item tax rates, configurable Indian GST (`CGST + SGST` intrastate and `IGST` interstate), shipping charges, amount paid, and balance due with deterministic 2-decimal rounding.
- **Multi-Page Vector PDF Engine**: Built with `pdf-lib` (no screenshots), supporting A4 and US Letter page sizes, embedded PNG/JPEG logos, wrapped descriptions, automatic multi-page pagination, and `Page X of Y` footers.
- **Dashboard & Analytics**: Live KPIs (Total Revenue, Outstanding Amount, Total/Paid/Pending/Overdue counts), recent invoices, and chronological activity feed.
- **Invoice & Client Management**: Search, status/date filtering, sorting, duplication, status transitions (`Draft` -> `Sent` -> `Paid`), CSV/JSON export, reusable client profiles, and client invoice history.
- **Authentication & Workspace Isolation**: Signed HTTP-only cookie sessions (`HMAC-SHA256`) + `bcryptjs` password hashing with a seeded Demo Workspace for instant evaluation.

## Quick Start

```bash
cd invoiceflow
npm install
npx prisma migrate dev
npm run dev
```

Open `http://localhost:3000`.
