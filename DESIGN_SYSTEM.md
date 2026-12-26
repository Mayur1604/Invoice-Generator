# Design System

## Color Tokens
- **Primary Accent**: Cobalt Blue (`#2563EB`, hover `#1D4ED8`)
- **Main Background**: `#FFFFFF` (Light) / `#090D16` (Dark)
- **Secondary Surface**: `#F8FAFC` (Light) / `#0F172A` (Dark)
- **Primary Text**: `#0F172A` (Light) / `#F8FAFC` (Dark)
- **Secondary Text**: `#64748B` (Light) / `#94A3B8` (Dark)
- **Semantic Statuses**:
  - `Paid`: Emerald (`emerald-50` / `emerald-700`)
  - `Sent`: Cobalt Blue (`blue-50` / `blue-700`)
  - `Partial`: Amber (`amber-50` / `amber-700`)
  - `Overdue`: Red (`red-50` / `red-700`)
  - `Draft`: Slate (`slate-100` / `slate-700`)

## Typography
- **Headings**: `Plus Jakarta Sans` (`--font-jakarta`)
- **UI Body**: `Inter` (`--font-inter`)
- **Numerical & Technical Data**: `JetBrains Mono` (`--font-jetbrains-mono`) with `font-variant-numeric: tabular-nums`

## Spacing & Motion
- **4px / 8pt Spacing Grid**: Consistent Tailwind spacing (`p-4`, `p-6`, `gap-4`, `gap-6`).
- **Micro-interactions**: `150ms` transitions on buttons, inputs, modals, and theme switches, respecting `@media (prefers-reduced-motion: reduce)`.
