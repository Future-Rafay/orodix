# Orodix

Multilingual SaaS commerce platform for small and medium businesses. One shared backend and database covers invoicing, catalog, customers, ledger-based inventory, POS, online storefronts, operations and reports. Every business is a **tenant**; tenant data is isolated with Postgres Row Level Security (RLS).

Project rules for humans and AI tools live in [AGENTS.md](AGENTS.md). Read it before changing code. Current state, open work and next steps: [docs/project-status.md](docs/project-status.md).

## Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS v4, in-house shadcn-style kit in `components/ui` |
| Database, auth, files | Supabase (Postgres, Auth, Storage, RLS) via `@supabase/supabase-js` and `@supabase/ssr` |
| i18n | next-intl, locales `en` (default), `de`, `fr` |
| Validation and forms | zod, react-hook-form |
| Email | Resend HTTP API (`lib/email/resend-client.ts`) |
| Tests | Vitest (unit), Playwright (e2e) |

There is no ORM. Data access uses the Supabase client; the schema lives in hand-written SQL files.

## Modules

Invoicing (draft, issue, PDF, email, payments, reminders), catalog, customers and price lists, ledger-based inventory, POS (terminals, register sessions, returns, layout designer), online storefronts with cart and checkout, operations (fulfillment, reservations, transfers, returns, promotions), reports, subscription limits, **team management** (Settings > Users & roles: invite by email, roles, deactivate; public `/invite/[token]` accept page), and **email campaigns** (Customers > Email Campaigns):

- Rich editor per language (en/de/fr) with eight starter templates, live preview, test send and duplicate.
- Sent only to active customers with marketing consent (checkbox on the customer form), each in their own language.
- Resend batch API, 100 per call with idempotency keys; resumable, failed recipients can be retried or excluded.
- Signed unsubscribe page plus RFC 8058 one-click endpoint (`app/api/marketing/unsubscribe`); HTML is sanitized on save and send.

## Getting started

Requirements: Node.js 20.9 or later, npm, and access to a Supabase project.

```powershell
npm.cmd install
Copy-Item .env.example .env.local   # then fill in the values
npm.cmd run dev
```

Open http://localhost:3000. After registering, the onboarding screen creates your first workspace (tenant + default branch).

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Browser-safe key; every query goes through RLS |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Server-only key that bypasses RLS. Never expose it to the browser |
| `APP_BASE_URL` | yes | Public base URL, e.g. `http://localhost:3000` |
| `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME`, `EMAIL_REPLY_TO` | for email | Invoice and team-invite email delivery |
| `MARKETING_EMAIL_FROM` | for campaigns | Sender address for email campaigns; falls back to `EMAIL_FROM` |
| `MARKETING_UNSUBSCRIBE_SECRET` | no | Signs unsubscribe links; falls back to the service role key |

`.env*` files are git-ignored except `.env.example`.

Resend only sends from domains verified in your Resend account. For a quick test, `MARKETING_EMAIL_FROM=onboarding@resend.dev` delivers only to the Resend account owner's inbox; for real customers, verify a domain (ideally a subdomain such as `news.<your-domain>`) and use an address on it.

## Database

- Migrations are plain SQL in [`sql/`](sql), numbered and written to be idempotent (`if not exists`, `drop ... if exists`). Apply new files in numeric order with the Supabase SQL editor, pgAdmin or `psql`.
- Every tenant-owned table has `tenant_id` and RLS policies based on `is_tenant_member()` and `has_any_tenant_role()`. Roles: `owner`, `admin`, `manager`, `staff`.
- Do not change tables by hand in the Supabase dashboard. Put every change in a new numbered file so the database never drifts from the code.
- Storage paths are tenant-scoped, for example `tenant-assets/{tenant_id}/logos/{file}`.
- **`.env.local` points at the production Supabase project.** Anything created locally is real data.
- Production was created from an older schema, so some early migrations never applied fully. `sql/029`–`039` (applied 2026-12-02/03) add the missing columns and tables, re-point legacy foreign keys, lock privileged functions to the service role, fix the POS role checks, use Swiss local dates (`036`), stop guest checkout overwriting customers (`037`), re-apply the current invoice functions (`038`) and ignore deactivated members (`039`). Everything through `048` is applied (checked 2026-12-06); `048` adds `tenant_invitations` and makes the RLS helpers require an active membership. See [the audit report](docs/reports/2026-12-02-platform-report.md).
- Some live function bodies differ from the repo files; migrations that change them edit the live body in place (see `035`–`037`).
- To run psql without typing the password, keep it in your own `%APPDATA%\postgresql\pgpass.conf`.
- Apply a new migration in one transaction with smoke tests inside a savepoint, and commit only if they pass (`psql -f`, `begin; ... commit;`). Prefer additive changes.
- SECURITY DEFINER functions that the server calls with the service-role client must be revoked from `public, anon, authenticated` (see `sql/032`).

## Project structure

```
app/[locale]/(auth)/        sign-in, register, onboarding
app/[locale]/(dashboard)/   admin: sales, catalog, customers, inventory, operations, pos, reports, settings
app/[locale]/store/         public storefront
app/[locale]/               public site, pricing, help
features/<module>/          domain logic: actions/, server/, components/, schemas.ts, types.ts
features/email-marketing/   campaigns: content.ts (render, sanitize, tokens), server/engine.ts (batch sending), actions.ts
features/team/              users & roles: roles.ts (who may manage whom), actions.ts (invite, role, deactivate, accept)
features/_shared/server/    action logger (logActionError, makeDebug), requireTenantRole() tenant/role guard
components/layout/          page shells, data table, headers
components/ui/              Button, Card, Input, Modal, Select, Table, ...
emails/                     transactional email templates (en/de/fr)
lib/                        Supabase clients, env parsing, routes, navigation, email,
                            postgrest.ts (search quoting, paging past 1,000 rows), dates.ts (Swiss local dates),
                            utils.ts (cn, takeSingle)
messages/                   translations (en, de, fr), one file per module, deep-merged in i18n/request.ts
sql/                        migrations and RLS policies
docs/                       product specs, domain model, Supabase architecture, screens
proxy.ts                    Next.js 16 request proxy (formerly middleware): locale and auth redirects
```

Pages in `app/` stay thin and call into `features/<module>/`. Sensitive workflows (issue invoice, record payment, post stock, send email) run as server actions.

## Scripts

| Command | What it does |
|---|---|
| `npm.cmd run dev` | Start the dev server |
| `npm.cmd run build` / `start` | Production build and serve |
| `npm.cmd run lint` | ESLint |
| `npm.cmd run format` / `format:check` | Prettier |
| `npm.cmd test` | Vitest unit tests |
| `npm.cmd run test:e2e` | Playwright tests |

## Documentation

Start with [`docs/project-status.md`](docs/project-status.md), then [`docs/03-domain-model.md`](docs/03-domain-model.md), [`docs/04-module-specs.md`](docs/04-module-specs.md) and [`docs/06-supabase-architecture.md`](docs/06-supabase-architecture.md).
