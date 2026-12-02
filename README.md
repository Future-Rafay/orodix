# Orodix

Multilingual SaaS commerce platform for small and medium businesses. One shared backend and database covers invoicing, catalog, customers, ledger-based inventory, POS, online storefronts, operations and reports. Every business is a **tenant**; tenant data is isolated with Postgres Row Level Security (RLS).

Project rules for humans and AI tools live in [AGENTS.md](AGENTS.md). Read it before changing code.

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
| `NEXT_PUBLIC_DEFAULT_LOCALE`, `NEXT_PUBLIC_SUPPORTED_LOCALES`, `APP_DEFAULT_LOCALE` | yes | Locale defaults (`en`, `en,de,fr`) |
| `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_FROM_NAME`, `EMAIL_REPLY_TO` | for email | Invoice email delivery |
| `SUPABASE_STORAGE_BUCKET_*` | for uploads | Storage bucket names (tenant assets, product media, document exports) |
| `SENTRY_DSN`, `POSTHOG_KEY`, `PDF_ENGINE_URL`, `CRON_SECRET` | no | Reserved; not used by the code yet |

`.env*` files are git-ignored except `.env.example`.

## Database

- Migrations are plain SQL in [`sql/`](sql), numbered and written to be idempotent (`if not exists`, `drop ... if exists`). Apply new files in numeric order with the Supabase SQL editor, pgAdmin or `psql`.
- `db/migrations/` is an older partial copy. Treat `sql/` as the source of truth.
- Every tenant-owned table has `tenant_id` and RLS policies based on `is_tenant_member()` and `has_any_tenant_role()`. Roles: `owner`, `admin`, `manager`, `staff`.
- Do not change tables by hand in the Supabase dashboard. Put every change in a new numbered file so the database never drifts from the code.
- Storage paths are tenant-scoped, for example `tenant-assets/{tenant_id}/logos/{file}`.

## Project structure

```
app/[locale]/(auth)/        sign-in, register, onboarding
app/[locale]/(dashboard)/   admin: sales, catalog, customers, inventory, operations, pos, reports, settings
app/[locale]/store/         public storefront
app/[locale]/               public site, pricing, help
features/<module>/          domain logic: actions/, server/, components/, schemas.ts, types.ts
components/layout/          page shells, data table, headers
components/ui/              Button, Card, Input, Modal, Select, Table, ...
lib/                        Supabase clients, env parsing, routes, navigation, email
messages/                   translations (en, de, fr)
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

Start with [`docs/03-domain-model.md`](docs/03-domain-model.md), [`docs/04-module-specs.md`](docs/04-module-specs.md) and [`docs/06-supabase-architecture.md`](docs/06-supabase-architecture.md).
