# Module Specs v3

## Auth
- Email/password using Supabase Auth
- Invite flow later
- Password reset supported

## Tenancy
- User can belong to one tenant initially
- Active tenant context still implemented for future multi-tenant memberships
- Owner role assigned on onboarding

## Catalog
- Items with EN/DE/FR translations
- Categories and subcategories
- Tax profile assignment
- Track inventory flag
- Base price and cost price

## Customers
- Customer groups
- Payment terms
- Preferred locale
- Default discounts
- Reminder overrides

## Invoicing
- Draft, issue, send, pay, overdue lifecycle
- Duplicate draft
- Snapshot data on issue
- Customer-aware pricing
- Server-side issuance logic

## Inventory
- Locations
- Opening balance
- Manual adjustments
- Stock posting on issued invoice for stock items

## Payments
- Partial and full payments
- Allocation records
- Status derivation

## Reminders
- Overdue detection
- Reminder levels 1–3
- Fee resolution priority: invoice > customer > tenant

## Subscription
- Free plan invoice limit
- Usage counter increments only on issued invoices
