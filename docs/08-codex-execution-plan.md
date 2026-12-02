# Codex Execution Plan v3

## Phase order
1. Foundation
2. Auth + i18n
3. Tenancy + onboarding + RLS
4. Catalog
5. Customers + pricing
6. Invoices
7. Inventory
8. Payments
9. Reminders
10. Subscription
11. Reports

## Rule
Do not start a later phase until acceptance criteria for the current phase are met.

## Required validation after each phase
- typecheck
- lint
- migration run status
- auth/permission smoke test
- locale smoke test
