# Project Architecture

## Architecture Pattern
InvoiceFlow is structured as a **modular monolith** using Next.js App Router:

- **`src/app/`**: UI pages (`/`, `/invoices`, `/invoices/new`, `/invoices/[id]`, `/clients`, `/settings`) and RESTful API Route Handlers (`/api/*`).
- **`src/components/`**: Reusable UI shell (`AppShell`, `ThemeProvider`, `ConfirmDialog`, `StatusBadge`, `EmptyState`, `ErrorBoundary`) and domain components (`InvoiceEditor`, `InvoicePreview`).
- **`src/lib/calculations.ts`**: Pure, deterministic financial calculation and status resolution engine shared by the live preview and server API routes.
- **`src/lib/validation.ts`**: Shared Zod schemas for invoices, clients, business profiles, app settings, and authentication, plus safe logo data URL validation.
- **`src/lib/pdf/generateInvoicePdf.ts`**: Vector PDF generator using `pdf-lib` with multi-page pagination and 5 template renderers.
- **`src/lib/auth.ts`**: HMAC-SHA256 signed HTTP-only session cookies and `bcryptjs` password hashing with per-user `userId` data isolation.
- **`src/lib/prisma.ts` & `prisma/schema.prisma`**: SQLite + Prisma ORM persistence layer with relational foreign keys and indexes.

## Security Boundaries
- **Server-Side Recalculation**: All financial totals (`subtotal`, `taxTotal`, `cgstTotal`, `sgstTotal`, `igstTotal`, `total`, `balanceDue`) are recalculated server-side on `POST /api/invoices` and `PUT /api/invoices/[id]`.
- **User Isolation**: Every database query and mutation scopes by `userId` from the verified session.
- **Safe File Handling**: Logo uploads are restricted to `PNG`, `JPEG`, and `WebP` data URLs under 1.5 MB; `SVG` and `HTML` data URLs are rejected.
