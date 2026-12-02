# UX Principles v3

## Product posture
This is a business operations product, not a marketing website. The UX must prioritize speed, clarity, and error prevention.

## Global principles
- Minimize clicks for frequent actions.
- Optimize for repeated daily use.
- Surface operational status clearly.
- Never hide critical commercial information behind hover-only UI.
- Keep actions close to the data they affect.
- Support keyboard-heavy data entry.

## Core screen pattern
Every business screen should fit one of these patterns:
1. List screen
2. Detail screen
3. Editor screen
4. Settings screen
5. Report screen

## List screen rules
- Top row: title, short description, primary action
- Second row: filters and search
- Third region: data table
- Right-side or row actions: quick actions only
- Bulk actions only when clearly justified

## Detail screen rules
- Header with title, identifiers, status badges, primary actions
- Summary cards for key commercial facts
- Tabs or sections for related data
- Right sidebar optional for metadata, history, and actions

## Editor screen rules
- Sticky action bar with Save Draft / Cancel / primary submit
- Inline validation
- Live provisional totals where relevant
- Sectional grouping with clear labels
- Avoid modals for major content entry unless it speeds up flow

## Tables
- Use consistent column naming
- Support sorting for stable fields
- Filters should persist in URL search params
- Dense mode default for operational tables

## Search
- Search inputs should debounce on client screens
- Search should match business identifiers, not only names
- For item search: SKU, barcode, translated name
- For customer search: code, name, email, phone
- For invoice search: number, customer, reference, amount, status

## Status design
Use badges consistently:
- neutral for draft
- informative for sent/issued
- warning for overdue / low stock
- success for paid / active
- destructive for void / inactive / blocked
