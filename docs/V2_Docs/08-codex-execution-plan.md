# 08 — Codex Execution Plan

## Order of implementation
1. Foundation, App Router, Tailwind, shadcn/ui, next-intl
2. Supabase integration and protected route shell
3. SQL migrations and RLS
4. Onboarding and tenant context
5. Branches
6. Catalog and translations
7. Customers and pricing overrides
8. Invoice drafting
9. Invoice issue transaction
10. Inventory posting
11. Payments
12. Reminders
13. PDF/email/templates
14. Reports
15. Feature gating/subscription enforcement

## Rule
Do not ask Codex to generate the whole app at once.
Run one prompt at a time and verify the acceptance criteria before the next prompt.
