# AGENT.md

## Mission
Build a production-grade, multilingual, multi-tenant commerce platform using **Next.js + Supabase**. The platform launches as an invoicing and inventory system and must be architected so **POS** and **eCommerce** become first-class channels on the same domain model without redesigning the schema.

## Non-negotiable architectural rules
1. **Tenant isolation is mandatory.** Every tenant-owned table must include `tenant_id`, use Supabase RLS, and be inaccessible across tenants.
2. **Business-critical mutations are server-side only.** Invoice issuance, payment allocation, reminder generation, stock posting, subscription usage counting, and any status transition must execute on trusted server-side code.
3. **Issued commercial documents are snapshot-based.** Once an invoice is issued, later changes to item names, taxes, translations, addresses, or template labels must not silently alter historical documents.
4. **Inventory is ledger-based.** Stock must be derived from movements, not from a single mutable quantity column.
5. **Channel attribution is required.** Every sale and every inventory movement must preserve whether it came from `invoice`, `pos`, or `ecommerce`, plus branch, user, and source metadata where applicable.
6. **Multilingual support is built in from day one.** UI, emails, document labels, and translatable master data must support `en`, `de`, and `fr`.
7. **Use a modular monolith.** Do not split into microservices in phase 1.
8. **Never use raw HTML template editing for end users in phase 1.** Templates are schema-driven.
9. **Prefer explicitness over cleverness.** Use clear module boundaries, explicit permissions, strongly typed DTOs, and deterministic workflows.
10. **Do not bypass RLS from the browser.** Never expose `SUPABASE_SERVICE_ROLE_KEY` to client code.

## Product scope
Phase 1 includes:
- tenant onboarding
- authentication and roles
- multilingual admin UI
- branches
- items and categories
- customers and customer groups
- tax profiles and payment terms
- invoice draft/edit/issue flows
- payments
- reminders
- inventory movements on invoice issue
- template selection and basic customization
- subscription limits

Phase 1 must remain schema-ready for:
- POS sales
- eCommerce storefront and online orders
- omnichannel reporting

## Tech stack
- Next.js App Router
- TypeScript
- Tailwind CSS
- shadcn/ui
- next-intl
- react-hook-form
- zod
- Supabase Auth
- Supabase Postgres
- Supabase Storage
- Postgres RLS
- Server Actions and Route Handlers
- Vitest
- Playwright

## Output expectations for Codex
When implementing any task:
- generate complete files, not pseudo-code
- include types
- include validation
- include loading and error states
- include empty states for list pages
- include comments only where they help explain business rules
- do not invent features outside spec
- do not simplify away tenant context, locale handling, or audit needs
- keep code organized by feature module

## Required coding patterns
- forms: `react-hook-form` + `zod`
- formatting: utility layer for currency, dates, numbers, locale
- server data access: feature-specific repositories/services, not scattered SQL
- authorization: centralized permission helpers
- mutations: server-side actions or route handlers with schema validation
- DB access: typed Supabase calls or SQL functions where transactionality is needed
- tests: unit tests for pricing/tax/status logic and E2E tests for critical workflows

## Folder rules
Use this structure:
- `/app/[locale]/...` for routes
- `/features/<domain>` for domain modules
- `/lib` for shared helpers
- `/db/migrations` for SQL
- `/db/policies` for policy scripts
- `/emails` for localized email templates
- `/messages` for UI locale dictionaries

## UX priorities
- fast invoice creation
- consistent list/detail/edit patterns
- keyboard-friendly data entry where practical
- responsive design for laptop and tablet widths
- predictable status badges and action placement
- minimal modal usage; prefer full-page forms for complex workflows

## Definition of done
A task is not done unless:
- code compiles
- routes render
- tenant isolation is preserved
- locale-aware labels work
- validation and empty states exist
- critical business rules are enforced server-side
