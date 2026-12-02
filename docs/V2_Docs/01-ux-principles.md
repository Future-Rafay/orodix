# 01 — UX Principles

## General UX Principles
1. Build for operators, not casual visitors.
2. Optimize for speed, predictability, and data density.
3. Use consistent screen anatomy across modules.
4. Reduce context switching by supporting quick-create modals for linked entities.
5. Keep the primary task obvious on each screen.
6. Use progressive disclosure: basic options first, advanced options inside drawers/accordions.
7. Preserve user work with autosave or unsaved-change warnings.
8. Support keyboard-heavy workflows for invoices, items, and searches.

## Global Layout Regions
- Top bar
  - tenant name / branch selector
  - global search launcher
  - locale switcher
  - profile menu
- Left sidebar
  - Dashboard
  - Sales
    - Invoices
    - Payments
    - Reminders
  - Catalog
    - Items
    - Categories
    - Product grouping
  - Customers
  - Inventory
  - Reports
  - Settings
    - Company
    - Branches
    - Taxes
    - Payment terms
    - Templates
    - Subscription
    - Users & roles
- Page header region
  - title
  - secondary metadata / breadcrumbs
  - primary actions
- Main content
- Optional right-side context panel for audit, quick preview, linked records

## Grid and spacing
- Admin pages use a max-width container only where readability requires it.
- List pages are full-width by default.
- Form pages use 2-column layout on desktop:
  - left: main form
  - right: configuration, summary, audit, tips
- Keep 24px to 32px page padding on desktop; 16px on tablet; 12px on mobile.

## Feedback standards
- Success toast for non-destructive quick saves
- Inline validation for form errors
- Banner alerts for blocking configuration issues
- Skeletons for loading states on lists/detail pages
- No hidden failures
