# Database Schema

Database: **SQLite** managed by **Prisma ORM** (`prisma/schema.prisma`).

## Entities & Relationships
- **`User`**: Core account (`id`, `email`, `name`, `passwordHash`).
  - 1:1 with `BusinessProfile`
  - 1:1 with `AppSettings`
  - 1:N with `Client`, `Invoice`, `Payment`, `ActivityLog`
- **`BusinessProfile`**: Default business details, logo data URL, GSTIN, state code, default currency/tax/terms, and auto-incrementing `invoicePrefix` + `nextInvoiceNumber`.
- **`AppSettings`**: Theme (`light` | `dark`), default template, default accent color, and PDF page size (`A4` | `LETTER`).
- **`Client`**: Saved client billing details (`name`, `company`, `email`, `phone`, `billingAddress`, `taxId`, `stateCode`).
- **`Invoice`**: Invoice metadata, `businessSnapshot` & `clientSnapshot` JSON, `gstMode`, discounts, shipping, calculated totals, `amountPaid`, `balanceDue`, and `status`. Indexed on `(userId, status)`, `(userId, dueDate)`, and `clientId`.
- **`InvoiceItem`**: Ordered line items (`sortOrder`, `name`, `description`, `quantity`, `unitPrice`, `discountPercent`, `taxRate`, and calculated line totals) with cascade delete on `Invoice`.
- **`Payment`**: Payment records linked to `Invoice` and `User`.
- **`ActivityLog`**: Chronological audit trail of invoice creation, updates, duplication, status changes, and deletions.
