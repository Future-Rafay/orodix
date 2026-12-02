# Screen Spec — Invoice Editor

## Route
`/[locale]/invoices/new`
`/[locale]/invoices/[id]`

## Purpose
Create and edit draft invoices quickly with strong keyboard support and clear totals.

## Header
- Page title: New Invoice / Edit Invoice
- Status badge if existing draft
- Primary actions:
  - Save Draft
  - Issue Invoice
  - Cancel / Back

## Layout
### Main content
1. Document header section
2. Line items section
3. Notes and terms section

### Right sidebar
1. Totals card
2. Payment summary card
3. Metadata card
4. Reminder/locale card

## Document header fields
- Branch
- Customer
- Document locale
- Issue date
- Due date
- Payment terms
- Reference number
- Customer note
- Internal note

## Line items grid
Columns:
- row number
- item search/autocomplete
- description
- quantity
- unit
- unit price
- discount
- tax
- line total
- row actions

## Item search behavior
- search by SKU, barcode, translated name
- keyboard navigation required
- selecting item fills:
  - description
  - unit
  - tax
  - base price or resolved customer price

## Totals card
Fields:
- subtotal
- discount total
- tax total
- fees total
- grand total
- paid amount
- balance

## Validation
- branch required
- issue date required
- at least one line required
- quantity > 0 for item lines
- unit price >= 0
- locale must be one of en/de/fr

## Behavior
- save draft stays on page
- issue invoice triggers server-side recalculation and snapshotting
- display server validation errors at form top and field level
