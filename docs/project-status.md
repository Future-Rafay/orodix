# Project status

Snapshot of what works, what is unfinished and what comes next. Update it when a feature lands or the plan changes.
Last updated: 2026-12-06.

## Working

- Invoicing: draft, issue (snapshot, numbering), PDF, email, payments, reminders log.
- Catalog, customers, customer groups and price lists, discount rules, tax profiles (under Catalog).
- Ledger-based inventory, operations (fulfillment, reservations, transfers, returns, promotions), reports.
- POS: terminals, register sessions, server-priced cart, returns, layout designer, receipts.
- Storefront: public catalog, product page with signed product images, cart, checkout (pay on invoice/pickup), per-tenant theme color.
- Email campaigns with consent, unsubscribe and batch sending.
- Team (Settings > Users & roles): invite by email, change role, deactivate/reactivate, public `/invite/[token]` accept page. Migrations through `048` are applied on production (checked 2026-12-06). The end-to-end email flow is **not tested yet** (see Resend below).
- UI revamp phases 1-10 done (`docs/ui-revamp-plan.md`). The style guardrail baseline is empty.

## Blocker: Resend email delivery

All email (invoices, campaigns, team invites) goes through Resend (`lib/email/resend-client.ts`). Resend only sends from a verified domain, so until one is verified and `EMAIL_FROM` / `MARKETING_EMAIL_FROM` use it, real delivery is unreliable. Fix this before testing any email feature. Claude's auto mode also blocks Claude from sending real emails: the owner clicks "send" in tests.

## Unfinished

| Area | State |
|---|---|
| Storefront online payment | Only pay on invoice/pickup. No card/TWINT provider. |
| Reminders and notifications | Logged, but no scheduled delivery (no cron/Vercel Schedules job). |
| Subscription billing | `/subscription/plan` and `/subscription/billing` are stubs; `subscription_plans` is empty, so there are no user or plan limits. |
| Settings stubs | Branches, Email, Languages, Payment terms, Taxes (settings copy), Templates still render `StubPage`. |
| Multiple workspaces per user | The app uses the first active membership. Accepting an invite is refused if the user already belongs to another workspace. A workspace switcher would lift this. |
| Invoice-level discount | Disabled (only 0 accepted) until VAT is applied after it. |
| Business behaviors | Loyalty, appointments and warranty toggles exist without behavior. |

## Next, in order (agreed 2026-12-06)

1. Verify a Resend domain, then test the team invite email end to end.
2. Reminder and notification delivery on a schedule (Vercel Schedules).
3. Swiss QR-bill on invoice PDFs.
4. Storefront online payments (TWINT/Payrexx or Stripe).
5. Fill the settings stubs (branches first), and subscription plans with limits.

## Test data on production

The storefront `claude-ui-test` (owner's tenant) has one test publication, `claude-ui-image-check` (item SRV-INSTALL), with en/de/fr content and the image `storefront-test/claude-ui-check.png` in `product-media`. Delete it when no longer needed.
