# 04 — Module Specs

## Auth and Tenant Onboarding
### Screens
- Login
- Register
- Forgot password
- First-run onboarding wizard

### Onboarding flow
1. User registers with email/password.
2. User confirms account if email verification is enabled.
3. First login triggers onboarding wizard.
4. Wizard collects:
   - company name
   - country
   - default currency
   - default locale
   - first branch name
5. System creates:
   - tenant
   - owner membership
   - default branch
   - starter tax profile placeholder optional
   - starter payment term placeholder optional

## Users and Profiles
### User profile
- name
- email (from auth)
- preferred locale
- avatar optional later
- default branch

### Tenant user management
- invite user
- set role
- activate/deactivate membership

## Subscription
### Views
- current plan
- invoice usage this month
- item count and user count
- feature gating notices
- upgrade CTA placeholder

## Product grouping
A product grouping module is distinct from category/subcategory.
Use it for merchandising or business grouping, especially for future eCommerce and reporting.
Examples:
- Seasonal
- Clearance
- Featured online
- POS quick keys

## Invoice module
### Listing screen
Columns:
- invoice number
- issue date
- due date
- customer
- branch
- channel
- status
- total
- paid
- balance
- last reminder
Actions:
- open
- print
- duplicate
- send
- record payment
Filters:
- status
- branch
- customer
- date range
- overdue only
- channel

### Detail screen
Regions:
- header summary card
- line items table
- totals card
- customer and billing card
- payment history card
- reminder history card
- activity/audit card
Actions:
- issue
- edit draft
- duplicate
- send email
- print
- record payment
- send reminder
- void

### Draft editor
Fields:
- branch
- locale
- customer
- issue date
- due date
- payment term
- reference number
- notes
Line editor:
- searchable item select
- description
- qty
- unit
- price
- discount type/value
- tax
- line total
Side summary:
- subtotal
- discount
- tax
- fees
- total
- paid
- balance

## Items module
### Listing screen
Columns:
- image
- SKU
- translated display name in current locale
- type
- category
- subcategory
- base price
- tax
- stock flag
- active
Actions:
- edit
- deactivate
- duplicate later
Filters:
- active/inactive
- type
- category
- inventory tracked
Search:
- SKU
- barcode
- translated name

### Detail/edit screen
Tabs:
- General
- Pricing
- Inventory
- Media
- Translations
General:
- SKU
- barcode
- type
- categories
- unit
- tax profile
- base price
- cost price
- active
Inventory:
- track inventory
- allow negative stock
- reorder level
- stock by branch preview
Translations:
- en/de/fr name + description

## Customers module
### Listing
Columns:
- code
- name
- email
- group
- preferred locale
- terms
- discount
- balance optional if cheap to compute
Filters:
- group
- locale
- active
Search:
- code
- name
- email
- phone

### Detail
Tabs:
- Overview
- Addresses
- Pricing overrides
- Invoices
- Payments
- Settings
Overview:
- identity/contact
- group
- payment terms
- locale
- reminder behavior
Settings:
- reminder fee override
- disable reminders
- default discount

## Subscription and product limits
- Show warnings at 80%, 90%, 100% of invoice quota
- Quota is tied to issued invoices only
