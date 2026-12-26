# Design Research & UI Pattern Synthesis

## Research Scope & Tooling Note
- **Mobbin MCP**: Attempted `search_screens` queries for `"invoice editor"`, `"invoice list"`, `"billing dashboard"`, and `"client list"` (`platform: "web"`). All calls were refused with: *"Mobbin MCP requires a paid plan."* Per project guidelines, no Mobbin findings were fabricated.
- **Alternative Design Benchmarks Researched**: Researched SaaS billing, invoicing, and financial UI patterns via **21st.dev**, **NicelyDone**, **ScreensDesign**, **Stripe Invoicing**, and **FreshBooks** web design references.

## Extracted Design Patterns

### 1. Split-Screen Invoice Editor (Core Experience)
- **Left Pane (~48% width)**: Structured vertical form grouped into logical sections (Invoice Meta, From/Business, Bill To/Client, Line Items, Discounts/Tax/Shipping, Notes & Payment Instructions) with keyboard-friendly tab flow and inline validation.
- **Right Pane (~52% width)**: Sticky live document canvas on a neutral slate backdrop (`#F8FAFC` light / `#0B1120` dark) showing an exact A4/Letter paper sheet with real-time updates, template switcher, accent color picker, zoom/fit controls, and direct PDF download.
- **Responsive Fallback**: Segmented `Edit` / `Preview` toggle bar on viewports `< 1024px`.

### 2. Dashboard Financial Cockpit
- **Top KPI Strip**: High-clarity metric cards computed from live database records: Total Revenue, Outstanding Balance, Paid Invoices, Pending & Overdue counts.
- **Recent Invoices & Activity Feed**: Actionable table of recent invoices with status pills (`Draft`, `Sent`, `Paid`, `Overdue`, `Partial`) and a chronological activity log (`Created`, `Marked Sent`, `Payment Recorded`, `Duplicated`).
- **Quick-Create Action**: Prominent Cobalt Blue (`#2563EB`) primary CTA in the header/sidebar.

### 3. Dynamic Line-Item Builder
- Inline-editable rows supporting Item Name, Description, Qty, Unit Price, Item Discount %, Tax Rate %, and computed Line Total (`tabular-nums`).
- Up/down reorder controls, smooth row addition/removal micro-interactions (~150ms), and empty-state guidance.

### 4. Filterable Invoice & Client Management Tables
- Instant search by invoice number or client/company name, status segmented tabs, date range filter, and column sorting.
- Destructive actions (Delete Invoice, Delete Client) gated behind accessible confirmation dialogs.
- Client detail drawer/view showing full invoice history and one-click "New Invoice for Client".

### 5. Visual Identity & Typography
- **Palette**: Primary Cobalt Blue `#2563EB`, Background `#FFFFFF`, Surface `#F8FAFC`, Text Primary `#0F172A`, Text Secondary `#64748B`, Emerald/Amber/Red semantic status tokens.
- **Typography**: `Plus Jakarta Sans` (headings), `Inter` (UI), `JetBrains Mono` (invoice numbers, tax IDs, tabular currency figures).
