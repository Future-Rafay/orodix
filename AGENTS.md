# AGENT.md

## Mission
Build a multilingual SaaS commerce platform that starts as online invoicing + inventory and evolves into POS + eCommerce on one shared backend and one shared database.

The codebase must use:
- Next.js App Router
- TypeScript
- Tailwind CSS
- shadcn/ui
- Supabase Auth
- Supabase Postgres
- Supabase Storage
- Supabase Row Level Security
- next-intl

Supported locales:
- en (default)
- de
- fr

## Non-Negotiable Product Constraints
1. Multi-tenancy is mandatory. Every tenant-owned table must carry `tenant_id`.
2. Tenant isolation must be enforced with Postgres RLS, not only application code.
3. All commercial transactions must carry source attribution:
   - sales_channel
   - branch_id
   - source_salesperson_id nullable
   - source_pos_terminal_id nullable
   - source_storefront_id nullable
4. Inventory is ledger-based. Do not use only an `items.stock_qty` style design.
5. Issued documents are snapshot-based and must not silently change when item/customer master data changes later.
6. UI and emails must be locale-aware.
7. System labels must never be hardcoded only in English.
8. Use server-side actions or route handlers for sensitive business workflows:
   - issue invoice
   - record payment
   - send reminder
   - post inventory
   - upload protected assets
9. Do not use service role credentials in the browser.
10. Documents, logos, and images must live in Supabase Storage buckets with tenant-scoped paths.

## Architecture Rules
- Build as a modular monolith.
- Keep business rules inside feature modules, not scattered in pages.
- Keep shared helpers in `/lib`, but domain logic belongs in `/features/*`.
- Prefer server components for data-heavy screens and client components only where interactivity is required.
- Use zod schemas at all form boundaries and server-action boundaries.
- Use typed DTOs and selectors instead of leaking raw DB rows everywhere.

## UX Rules
- Prioritize dense, admin-friendly workflows.
- Listing screens must support filtering, search, sorting, pagination, and quick actions.
- Forms must support autosave where appropriate for long documents.
- Invoice and item entry must be keyboard-efficient.
- Global navigation must be stable across modules.
- Use a consistent list/detail/create/edit mental model across all modules.
- Empty states must explain the next action.
- Errors must be explicit and actionable.

## Styling Rules
- Use Tailwind and shadcn/ui only.
- Do not introduce a second component system.
- Use semantic spacing tokens and consistent page shells.
- Default to neutral, business-grade styling.
- Avoid novelty UI or marketing-style visuals in the admin area.
- Design tokens live in `app/globals.css` (colors, 3 radii: `rounded-sm` 6px, `rounded-md` 8px, `rounded-lg` 12px, shadows `shadow-xs` / `shadow-overlay`). Use token utilities (`bg-primary`, `text-muted-foreground`, `bg-danger-soft`), never hex colors, raw palette classes (`bg-red-50`) or `rounded-[..]`. `tests/style-guardrail.test.ts` enforces this; its baseline may only shrink.
- Primitives live in `components/ui/` (shadcn/ui on Radix). Destructive confirmations use `AlertDialog`, never `window.confirm()`. Menus use `DropdownMenu`, side panels `Sheet`. Form fields stay native (`Input`, `Select`, `Checkbox`) for react-hook-form.
- `/en/dev/ui` (dev only) shows every primitive; check new UI there first. Revamp phases: `docs/ui-revamp-plan.md`.

## Data and DB Rules
- Write migrations in `/sql`.
- Do not hand-edit production tables from the dashboard.
- Every migration must be idempotent where practical and ordered.
- Add indexes for foreign keys and for columns used in RLS predicates.
- Use enums only for bounded global values. Use tables for tenant-configurable values.

## Security Rules
- RLS on every tenant-owned table.
- Storage policies must enforce tenant path ownership.
- Use security definer functions only where justified and keep them minimal.
- Log important mutations in `activity_log`.
- Never trust client-supplied totals.

## Document Workflow Rules
- Draft invoices are editable.
- Issued invoices count toward subscription limits.
- Document numbers are assigned on issuance unless explicitly configured otherwise.
- Issuing an invoice snapshots customer, item, pricing, taxes, locale, and template version.
- Stock posting happens on issue for stock items if the tenant setting is enabled.

## Deliverable Quality Bar
Every implemented feature must include:
- schema or migration changes if applicable
- server-side validation
- UI states: loading, empty, error, success
- permissions checks
- localization hooks/messages
- basic tests for critical business logic

## Codebase Conventions (learned from the 2026-12-02 audit)
- Any server action that writes with the admin (service-role) client must first call `requireTenantRole(tenantId, roles)` from `features/_shared/server/tenant-access.ts`. A tenantId from form data is never trusted on its own.
- Never take prices, totals or payment status from the client. Recompute them on the server from the database.
- A `"use server"` file may only export async functions, or `next build` fails.
- `redirect()` throws: call it after `try/catch`, or call `unstable_rethrow(error)` first in the `catch`.
- Supabase errors are plain objects, not `Error` instances: log them with `logActionError` instead of relying on `instanceof Error`.
- User search text inside PostgREST `.or()` filters must go through `ilikeValue()` from `lib/postgrest.ts`.
- Supabase returns at most 1,000 rows per query: use `fetchAllRows()` for anything that can grow, and `chunk()` for long `.in()` lists.
- "Today" means Swiss local time: use `todayIn()` from `lib/dates.ts`, not `toISOString().slice(0, 10)`.
- Translations live in per-module files (`messages/<module>.{en,de,fr}.json`) registered in `i18n/request.ts`. Add every key in all three locales. Never put `{{` in a message: next-intl reads `{` as a placeholder.
- Email campaigns go only to customers with `marketing_consent_at` set and `marketing_opt_out_at` empty. Staff can never re-subscribe a customer who unsubscribed.
- Membership checks must filter `is_active = true`; prefer `requireTenantRole()` over a new copy of the query.
- Shared helpers exist, do not copy them: `takeSingle()` (`lib/utils.ts`), `makeDebug()` (`features/_shared/server/action-logger.ts`), `requireTenantRole()`, `ilikeValue()` / `fetchAllRows()` / `chunk()`, `todayIn()`.
- POS: the till shows and charges the server's price from `previewPosCartAction` (customer/group prices, discount rules). Never let a payable total come only from the client estimate.
- Storefront: sellability uses `getStorefrontAvailability()` + `hasSellableStock()` (stock on hand minus reservations); checkout re-checks stock at order time.
- Invoices: a typed unit price sets `manualUnitPrice`; issuing pins the saved draft prices and discounts instead of recalculating them. Invoice-level discount is disabled (only 0 accepted) until VAT is applied after it.
- Vitest does not typecheck: run `npx.cmd tsc --noEmit -p .` as well before calling work done.
- Never run `npm run build` while `npm run dev` is running: both write `.next` and the dev server breaks.

## Current Status
- What works, what is unfinished and the agreed next steps: `docs/project-status.md`. Read it before picking new work, and update it when a feature lands.
- Email delivery through Resend is the open blocker: test email features only after a verified sending domain is set up. Claude may not send real emails itself; the owner clicks send.

## Feature Conventions (2026-12-06)
- Team: role rules live in `features/team/roles.ts` (`assignableRoles`, `canManageMember`). Owners manage admins and below, admins manage managers and staff, nobody changes their own access or an owner. Team server actions require `owner`/`admin` via `requireTenantRole`.
- Invitations (`tenant_invitations`): only a SHA-256 hash of the link token is stored; links work once and expire after 7 days. The table has RLS on with no policies: read and write it only from server code with the admin client.
- A user has one workspace: the app uses the first active membership. Do not add a second active membership for a user until a workspace switcher exists.
- Login keeps a `/{locale}/invite/...` redirect even for users without a workspace (`getPostAuthPath`).
- Storefront images live in the private `product-media` bucket: sign them with `getStorefrontImageUrls()` / `getStorefrontImageUrl()` (`features/ecommerce/server/repository.ts`), which sign only paths under the storefront's own tenant folder.
- PostgREST embeds need a real foreign key: the item's tax profile is reached through `catalog_items(tax:tax_profiles(...))`, not from a publication.
- Email templates are plain TS modules in `emails/` with en/de/fr copy. Escape user text with `escapeHtml` from `features/email-marketing/content.ts`.

## Production Database
- Local `.env.local` uses the production Supabase project: test data created locally is real.
- Production schema drifted from `sql/`; `029`-`039` align it (applied 2026-12-02/03). Check the live schema before assuming a `sql/` file was applied.
- Some live function bodies differ from the repo files. To change one, edit the live body in place (`pg_get_functiondef` + `replace`, raise an exception if the expected text is missing), as in `035`-`037`.
- Keep function signatures identical when replacing: same signature keeps the `032` grants, a new signature creates an overload with default PUBLIC execute.
- SECURITY DEFINER functions called with the service-role client must check the server-passed `p_actor_id`, never `auth.uid()` (it is null there).
- Dates inside SQL use `public.tenant_today(p_tenant_id)` (tenant time zone, default `Europe/Zurich`), not `timezone('utc', now())::date`.
- Run new migrations as a single transaction with smoke tests in a savepoint, commit only when they pass, and keep them additive unless the owner approves a structural change.
- Applied on production: everything through `048` (043-048 checked live 2026-12-06). A commit message saying "not yet applied" can be out of date: check the live schema.
- Since `048`, `is_tenant_member`, `has_tenant_role` and `has_any_tenant_role` require `tenant_memberships.is_active = true`: a deactivated member loses RLS access.
- Running psql: the password comes from the owner's `pgpass.conf`. The sandboxed shell cannot read it, so run psql in the user's terminal (`run_in_terminal`). First do a dry run (`-c 'begin;' -f <file> -c 'rollback;'`), then apply with `--single-transaction` after the owner approves.
