# Detailed Module Specifications

## 1. Authentication and onboarding
### Functional requirements
- email/password auth via Supabase Auth
- registration flow
- login flow
- forgot/reset password
- post-registration onboarding creates tenant, membership as owner, and default branch
- protected routes require active session and tenant membership

### UI screens
- login
- register
- forgot password
- onboarding/company setup

## 2. Users and profiles
### Functional requirements
- current user profile view
- basic user menu
- future invite users workflow
- role display in settings

### Minimum fields
- full_name
- avatar_path optional
- preferred_locale

## 3. Branches
### Functional requirements
- list branches
- create branch
- edit branch
- activate/deactivate
- default branch selection in UI context

## 4. Catalog
### Categories and subcategories
- create/edit/list category and subcategory
- translatable names
- active/inactive

### Items
#### Required fields
- SKU
- barcode optional
- item type
- translated name (en required, de/fr optional)
- translated description optional
- category/subcategory
- unit of measure
- tax profile
- base price
- cost price optional
- track inventory
- allow negative stock
- reorder level
- active flag
- image upload to Supabase Storage

#### Item list columns
- name
- SKU
- category
- type
- price
- stock status summary
- active

#### Item search
- search by SKU
- barcode
- translated name
- category filters

## 5. Customers
### Required fields
- customer code
- display name
- legal name optional
- email
- phone
- tax number optional
- customer group
- default payment term
- default discount percent
- reminder fee override
- reminders disabled flag
- preferred locale
- billing and shipping addresses

### Customer list columns
- display name
- email
- group
- payment term
- preferred locale
- active

## 6. Pricing
### Rules
Priority order:
1. customer-specific fixed price
2. customer-group fixed price
3. item base price
Then optional discounts:
- customer-specific discount
- group default discount
- line override

### Phase-1 exclusions
- quantity breaks
- promotions by date range

## 7. Taxes
- code
- name
- rate
- inclusive/exclusive
- default flag
- active flag

## 8. Payment terms
- name
- due days
- default flag

## 9. Invoices
### Invoice list columns
- invoice number
- customer
- branch
- issue date
- due date
- status
- total
- balance
- locale

### Draft editor sections
1. header
   - branch
   - customer
   - issue date
   - due date
   - locale
   - reference number
2. line items table
   - item search/select
   - description
   - quantity
   - unit
   - price
   - discount
   - tax
   - line total
3. summary panel
   - subtotal
   - discount
   - tax
   - fees
   - total
   - balance
4. notes
   - customer note
   - internal note

### Actions
- save draft
- issue invoice
- duplicate
- print/PDF later in sequence
- send email later in sequence
- record payment from detail page

### Business rules
- number assigned on issue
- issued invoice increments usage counter
- issued invoice snapshot is immutable
- stock-posting happens on issue for stock items only when tenant setting enabled

## 10. Payments
- record payment against invoice
- partial or full
- update paid and balance
- derive status

## 11. Reminders
- identify overdue invoices
- manual send in phase 1
- resolve reminder fee from invoice override > customer override > default rule
- locale of reminder follows document locale snapshot

## 12. Subscription
- store plan and invoice monthly limits
- enforce limit on issue, not on draft

## 13. Reports
- invoice list report
- overdue report
- payments report
- stock on hand
- stock movement
- sales by customer
- sales by item
- sales by channel (invoice now, others schema-ready)
