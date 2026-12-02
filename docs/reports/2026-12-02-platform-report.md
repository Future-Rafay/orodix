# Orodix: Email Marketing, Platform Audit and Fixes (2 Dec 2026)

## Summary
- The new email marketing module is built, tested and live on the production database.
- An audit found serious problems:
  - security holes that could be used without logging in
  - a production database that did not match the code, which broke invoicing, POS, stock and the storefront
  - a production build that had never worked
- All critical items are fixed and verified. A few product-level items remain (listed at the end).
- 30 commits on `main`, **not pushed yet**. Tests: 202 passing (was 186). Lint: 0 errors (was 1). `next build`: passes (was failing).

## 1. Email marketing
- Campaigns can be written in English, German and French. Each customer gets their own language, falling back to the default.
- Only active customers who gave marketing consent receive campaigns. A consent checkbox is on the customer form. Customers who unsubscribed cannot be re-subscribed by staff.
- Sending uses the Resend batch API: 100 emails per call, with idempotency keys so nothing is sent twice. Sends can be resumed and failed emails retried. Consent is checked again at send time.
- Every email gets a footer with the company name, the company address and an unsubscribe link. It also supports Gmail/Yahoo one-click unsubscribe (RFC 8058). The unsubscribe page is public, signed and shown in the customer's language.
- Bodies are plain text that the system turns into safe HTML, so no HTML injection is possible.
- Only owners, admins and managers can manage campaigns. This is enforced in the server actions and by RLS (database row rules).
- Admin pages are under Customers → Email Campaigns:
  - list
  - new campaign
  - detail page with editor, audience filters (customer group and language), test send, send with confirmation, delivery results, retry, and draft delete in a separate danger zone
- **Verified:** created a draft in the browser and checked it in the database. A test send without an API key shows a clear setup message. The unsubscribe API rejects bad tokens. There are 12 unit tests.
- **Not verified:** real sending. Resend is not configured yet (see the manual steps).

## 2. Errors found and fixed

### Security
- **Operations actions:** 11 actions (stock, transfers, returns, promotions, coupons) had no login or tenant check. Anyone could change another tenant's data.
- **Storefront admin actions:** had no auth check, and products could be published from another tenant's catalog.
- **Checkout:** trusted a "payment captured" flag sent by the browser. An order could be marked paid for free.
- **Database functions:** creating orders, recording payments, issuing invoices and onboarding were callable by anyone with the public key. They are now server-only (`sql/032`).
- **POS refunds:** used whatever price the client sent, and the same line could be returned twice.
- **Carts:** cart edits were not limited to the shopper's own cart.
- **CSV exports:** formula injection in report exports.

### Broken flows
- **Production build:** `next build` had never worked, because of a non-async export in `pos-actions.ts`.
- **Production database:** it was built from an older schema.
  - Added the missing columns and tables (`sql/031`): activity log, invoice workflow settings, delivery logs, storefront fields, source attribution.
  - Pointed the legacy foreign keys at the real tables (`sql/033`, `sql/034`). The legacy tables were checked empty first.
- **POS functions:** every POS sale, session close and receipt reprint failed with "Forbidden" (`sql/035`).
- **Onboarding:** failed because of the `tenant_subscriptions` drift and an unapplied migration (`sql/018`, `sql/029`).
- **Invoice actions:** save, issue and duplicate showed "NEXT_REDIRECT" as an error after succeeding.
- **POS pricing:** customers with percent-only special prices were charged CHF 0 at the till.
- **Search:** a comma or bracket in a search box crashed list pages.
- **Company settings:** showed "saved" to managers while nothing was saved.
- **Held sales:** a held sale could be resumed twice.
- **Checkout lines:** checkout dropped lines that had no tax profile.
- **POS return writes:** returns ignored failed database writes.
- **Report export:** could pick a different tenant than the one on screen.
- **Form errors:** the onboarding and category forms showed no field errors.
- **Dashboard:** showed fake numbers. It now shows real tenant data.

### Translations
- Fixed the translation file merge: German and French were losing whole sections.
- Added 145 missing storefront, cart and checkout texts per language.
- Repaired 87 broken French accents and 17 "?" characters.
- Result: 0 missing translation keys in en, de and fr.

### Cleanup
- Removed the stale `db/` schema copy (5,384 lines).
- Removed the unused environment variables.
- Renamed `AGENT.md` to `AGENTS.md` and wrote a real README.

## 3. Database changes (all applied to production)
Every change was dry-run in a transaction with smoke tests and committed only when they passed. Nothing was dropped or deleted except empty legacy foreign keys.

| File | What it does |
|---|---|
| `018` (existing), `029` | Fix workspace onboarding |
| `030` | Email marketing tables and consent columns |
| `031` | Missing columns and tables (additive) |
| `032` | Lock privileged functions to the server |
| `033`, `034` | Movement types, re-pointed foreign keys |
| `035` | POS functions check the server-verified user |

## 4. Remaining issues (not fixed)
1. **Dates use UTC, not Swiss time.** Sales after midnight in Zurich land on the previous day. Fixing this needs changes in the SQL functions and about 14 code places.
2. **Reports stop at 1,000 rows, and the payments report can fail.** Reports should total in SQL.
3. **The invoice editor preview and the saved invoice can differ.** This affects typed prices and tax-inclusive profiles. A pricing test is also needed.
4. **Walk-in POS sales are booked to the oldest customer.** This needs a product decision (a "Walk-in" customer).
5. **Anonymous checkout overwrites an existing customer's details when the email matches.** This is in the `create_ecommerce_order` function.
6. **The POS preview price differs from the server price for customers with special pricing.**
7. **Storefront stock is never checked.**
8. **Some older function bodies in production are stale:** `apply_invoice_payment`, `log_invoice_reminder` and `finalize_invoice_issue`. They are safe now because only the server can call them.
9. **Lean items:** the tenant membership check is copied in about 17 places, plus duplicate helpers and 7 unused POS wrapper actions.

## 5. Manual steps
- **Real email sending:** add `RESEND_API_KEY` and `MARKETING_EMAIL_FROM` to the environment, and verify the sending domain in Resend.
- **Production data:** local development uses the production database, so test records you create are real. Consider a separate dev Supabase project.
- **Push:** run `git push` to send the 30 commits to GitHub.
