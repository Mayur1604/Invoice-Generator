# Feature Status

## Implemented & Verified
- [x] Dashboard with live KPIs (Total Revenue, Outstanding, Paid/Pending/Overdue/Draft counts, Recent Invoices, Activity Feed)
- [x] Split-screen Invoice Editor with mobile Edit/Preview toggle
- [x] 5 distinct Invoice Templates (`minimal`, `modern`, `corporate`, `creative`, `professional`) + custom accent colors
- [x] Line-item builder (add, remove, reorder up/down, per-item discount & tax)
- [x] Automatic financial calculations + Indian GST (`CGST + SGST` / `IGST`) + multi-currency formatting (`USD`, `EUR`, `GBP`, `INR`, `CAD`, `AUD`, `JPY`, `SGD`, `AED`)
- [x] Real multi-page vector PDF generation (`pdf-lib`) for saved invoices and live unsaved previews
- [x] Invoice management (search, status filter, date range filter, sort, duplicate, status updates, delete confirmation, CSV/JSON export)
- [x] Client management (CRUD, search, invoice history modal, one-click invoice creation)
- [x] Settings (business profile, logo upload, GSTIN, numbering, defaults, light/dark theme, A4/Letter page size)
- [x] Signed cookie authentication + Demo Workspace seed

## External Configuration / Future Extensions
- **PostgreSQL Migration**: Update `datasource db { provider = "postgresql" }` in `prisma/schema.prisma` and set `DATABASE_URL` in `.env` for multi-instance cloud hosting.
- **Email Delivery**: Integrate an SMTP/transactional provider (e.g., Resend/Postmark) to email PDFs directly to clients.
- **Payment Gateway**: Connect Stripe Payment Links / Razorpay webhooks for online payment collection.
