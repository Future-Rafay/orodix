# SQL and Policy Specification

## Migration order
1. extensions
2. enums
3. tenants and memberships
4. profiles and branches
5. catalog
6. customers and pricing
7. templates and numbering
8. sales documents
9. inventory
10. payments and reminders
11. subscriptions and usage
12. helper functions
13. RLS policies
14. storage notes and seeds

## SQL requirements
- use `gen_random_uuid()` primary keys
- add `created_at` and `updated_at` to mutable business tables
- use FK constraints consistently
- index `tenant_id` and major query fields
- use enums for bounded values
- use translation tables instead of JSON for translatable master data

## Policy model
### General read
Any active tenant member can read tenant-owned records unless module rules restrict further.

### Restricted writes
- owner/admin: settings, branches, subscriptions, templates
- owner/admin/accountant/sales: customer and invoice drafts
- owner/admin/accountant: taxes, payment terms, reminders
- owner/admin/inventory_manager: stock adjustments and item writes
- payments: owner/admin/accountant/cashier

## Workflow note
Invoice issuance and payment allocation must be enforced through server-side transaction logic, not open-ended client updates.
