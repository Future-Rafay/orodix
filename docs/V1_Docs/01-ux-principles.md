# UX Principles and UI Design Specification

## Design goals
- operational clarity over visual novelty
- dense enough for business users, not cluttered
- optimized for repetitive admin work
- responsive for desktop and tablet
- locale-aware spacing for German/French longer labels

## Visual style
- clean SaaS admin interface
- neutral palette with single brand accent configurable later
- large enough hit targets for tablet use
- generous whitespace in forms, tighter density in tables

## Global layout regions
1. **Top app bar**
   - tenant switcher placeholder
   - branch selector
   - global search placeholder for later
   - language switcher
   - user menu
2. **Left navigation rail**
   - dashboard
   - sales
     - invoices
     - payments
     - reminders
   - catalog
     - items
     - categories
   - customers
   - inventory
   - reports
   - settings
     - company
     - branches
     - taxes
     - payment terms
     - templates
     - subscription
3. **Page header region**
   - title
   - subtitle
   - primary action button
   - contextual secondary actions
4. **Content region**
   - filters toolbar
   - table or form body
5. **Right-side inspector optional**
   - only for future compact detail view; avoid in phase 1 except where explicitly required

## Standard page patterns
### List page
- page title and count summary
- filters row
- search input
- bulk actions only when needed
- sortable columns where business value exists
- pagination or infinite load only after performance need
- empty state with CTA

### Detail page
- breadcrumb
- title + status badge
- action bar
- summary cards
- tabs only if content is substantial
- audit snippets for who/when created/updated where useful

### Edit/create page
- grouped form sections
- sticky action bar at top or bottom on long forms
- inline validation
- autosave only for invoice draft, not generic admin forms

## Buttons
- Primary: create/save/issue/send
- Secondary: cancel/back/export
- Danger: void/delete only with confirmation

## Status design
Use consistent colored badges with icon optional:
- draft
- issued
- sent
- partially_paid
- paid
- overdue
- void

Never encode status by color alone; always include text.

## Table behavior
- first column often primary entity name/number
- last column actions menu
- right-align numeric and currency columns
- use locale-aware formatting
- truncation with tooltip only on long text columns

## Search behavior
- debounce text inputs
- preserve filters in URL query state
- search across translated item names where relevant
- show zero-result helpful text

## Accessibility
- keyboard reachable controls
- visible focus states
- labels always present for inputs
- semantic headings
- contrast sufficient in light mode
