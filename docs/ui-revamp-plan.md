# Orodix UI Revamp Plan

Status: Phases 0-10 implemented (2026-12-05). Open: after-screenshot set (needs a test login), help-article and business-template content in de/fr, print preview check.

## Decisions (agreed with Rafay)
- Logo: Claude designs an SVG mark + wordmark; replaceable later.
- Color: neutral surfaces + dark ink text + one brand accent (Swiss, business-grade). No gradients, no glass blur in the admin.
- Dark mode: every color is a token with a dark value defined; ship light only now.
- Scope: all surfaces (admin, auth, POS, marketing site, storefront), phase by phase, no pause between phases.

## Why the UI feels uneven (audit, 2026-12-05)
The spec already exists (`docs/01-ux-principles.md`, `docs/components/*`). The code never got a real system to follow it with:

| Problem | Evidence |
|---|---|
| shadcn/ui is in AGENTS.md but not in the repo | no `components.json`, no Radix; `components/ui/*` are 10 hand-rolled files |
| Missing primitives | no Dropdown, Sheet, Popover, Tooltip, Tabs, Toast, AlertDialog; 7 `window.confirm()` calls |
| Page shells built but unused | `PageShell`, `ListPageShell`, `FormPageShell`, `DetailPageShell`, `DataTable`: 0 uses. `PageHeader`: 40 of 104 pages |
| 13 corner radii | `rounded-2xl` x125, `xl` x64, `[22px]` x23, `[24px]`, `[28px]`, `[30px]`, `[32px]`, `[36px]`... |
| Color drift | ~25 hardcoded hex values + raw `slate/red/emerald/amber` classes; POS, storefront, marketing use a separate green/navy palette |
| No loaded font | `Aptos, Segoe UI` stack: different font on Mac vs Windows |
| No brand | "OX" text box in the marketing header; sidebar shows hardcoded English "Commerce Admin" |
| Fake controls | tenant/branch buttons in the top bar look like dropdowns and do nothing |
| Ad-hoc responsive | fixed 292px sidebar, custom mobile overlay, tables never collapse on phones, h1 from `text-xl` to `text-7xl` |

## Ground rules for every phase
- UI only: no business logic, schema or server-action changes. Behavior stays identical.
- Keep the import paths of `components/ui/*` stable so the 194 `.tsx` files keep compiling while migrating.
- Every label goes through next-intl in en/de/fr (German labels are ~30% longer: test with `de`).
- Destructive actions use `AlertDialog`, are visually separated from primary actions, never next to Save.
- Each phase ends with `npx.cmd tsc --noEmit -p .`, `npm.cmd test`, `npm.cmd run build`, and screenshots at 375 / 768 / 1280 px.
- One commit per concern (tokens, a primitive, a module), never one giant commit.

## Phase 0: Baseline and safety net
- Playwright script that logs in with a test account and screenshots every admin route at 375 / 768 / 1280 px ("before" set).
- `/dev/ui` kitchen-sink page (dev only) that renders every primitive and template: the place to judge consistency.
- Done when: before-screenshots exist for all routes and `/dev/ui` renders.

## Phase 1: Design foundation
- **Tokens** in `app/globals.css` (Tailwind v4 `@theme`), light + dark values:
  - Color: `background`, `surface`, `surface-muted`, `border`, `border-strong`, `foreground`, `muted-foreground`, `primary` (brand accent), `success`, `warning`, `danger`, `info`, each with a `-soft` and `-foreground` pair.
  - Radius: 3 steps only: `sm` 6px (inputs, badges), `md` 8px (buttons, cards), `lg` 12px (dialogs, sheets) + `full` for pills/avatars.
  - Shadow: 2 steps (`sm` for raised controls, `lg` for overlays). Cards use a border, not a shadow.
  - Type scale: page title, section title, body, small, caption; tabular figures for all money/quantity cells.
  - Spacing: a 4px grid; page padding and gaps defined once in the shell.
- **Font** via `next/font` (Inter, self-hosted: same on every device, full de/fr glyphs).
- **shadcn/ui for real**: `components.json`, Radix primitives. Regenerate `Button, Input, Select, Textarea, Checkbox, Badge, Card, Table, Modal→Dialog` keeping their current props, and add `DropdownMenu, Sheet, AlertDialog, Popover, Tooltip, Tabs, Switch, Label, Separator, Skeleton, Toast (sonner), Command`.
- **Guardrail**: a vitest check that fails on hex colors, raw palette classes (`bg-red-50` etc.) and arbitrary `rounded-[..]` in `app/`, `features/`, `components/` (with an allow-list that shrinks each phase, empty at the end).
- Update AGENTS.md styling rules to point at the tokens and primitives.
- Done when: `/dev/ui` shows every primitive on the new tokens; whole app compiles and still works.

## Phase 2: Brand
- Logo: SVG mark + wordmark, `Logo` component (mark only / full), favicon, app icons, `manifest.ts`, email header in `emails/`.
- Replace "OX" box and hardcoded "Orodix / Commerce Admin".
- Done when: logo appears identically in sidebar, auth, marketing header, favicon, emails.

## Phase 3: App shell
- **Sidebar**: 248px, grouped and collapsible, active state from tokens; icon-only rail at `md`–`lg`; `Sheet` drawer on phones.
- **Top bar**: breadcrumb + page context on the left; help, locale, user menu on the right. Tenant/branch switcher becomes a real `DropdownMenu` if switching is supported, otherwise a plain label (no fake buttons).
- **Command palette** (Ctrl+K) to jump to any nav item or create invoice/item/customer: matches the keyboard-efficient rule.
- One content width and padding for all pages; sticky header behaves the same everywhere.
- Done when: shell works at 375 / 768 / 1280 with keyboard and screen reader; no hardcoded strings.

## Phase 4: Page templates (the five patterns from `docs/01-ux-principles.md`)
- Built (2026-12-05) as one `PageShell` (props: `back`, `meta`, `primaryAction`, `secondaryActions`, `filtersSlot`, `aside`) instead of five components; `PageHeader` restyled in place for its 40 callers. Parts: `DataTableToolbar`, `DataTable` (cards below md), `Pagination`, `EmptyState`, `StatCard`, `FormSection`, `FormActions`, dashboard `loading.tsx` + `error.tsx`. Settings sub-nav skipped: the sidebar already lists every settings page.
- `ListPage`: header (title, description, primary action) → filter bar (search, filters in URL params) → `DataTable` → pagination. Table becomes stacked cards below `md`. Row actions in a `DropdownMenu`.
- `DetailPage`: header with identifier + status badge + actions, summary stat cards, `Tabs` for related data, optional right column.
- `EditorPage`: form sections + sticky bottom action bar (Cancel · Save draft · primary), inline errors, danger zone separated at the bottom.
- `SettingsPage`: settings sub-nav (left on desktop, select on phone) + sections.
- `ReportPage`: filters, stat cards, table, print button.
- Shared parts: `FilterBar`, `Pagination`, `EmptyState` (icon + next action), `StatCard`, `FormSection`, `StatusBadge` (tones exactly as in the UX doc), loading skeletons.
- Done when: every template is on `/dev/ui` with loading / empty / error / success states.

## Phase 5: Admin module migration (one commit per module)
Order by how much Mahmood sees it:
1. Dashboard
2. Sales: invoices list, invoice editor, invoice detail, payments, reminders
3. Catalog: items, categories, tax profiles, product grouping
4. Customers: customers, groups, pricing rules
5. Email marketing campaigns
6. Inventory + operations: stock, adjustments, locations, transfers, reservations, returns, fulfillment
7. Reports
8. Settings + subscription (branches, email, languages, payment terms, taxes, templates, users/roles, POS settings, plan, billing)
9. Storefronts admin, promotions, notifications
- Each module: every page on a template, `window.confirm` → `AlertDialog`, no allow-list entries left for that module, after-screenshots compared with before.

## Phase 6: Auth and onboarding
- Login, register, forgot/reset password, onboarding on one centered auth layout with the logo; same form primitives as the admin.

## Phase 7: POS register
- Same tokens, its own touch-first layout: large hit targets (min 44px), tablet landscape as the main target, phone fallback.
- Move the `.pos-*` CSS in `globals.css` into the component layer; remove the separate green palette.
- Done 2026-12-05: register, layout designer, returns, templates and session forms translated (en/de/fr) and on tokens; `window.confirm` replaced by `AlertDialog`; the dark cart panel is now a light card with Pay/Complete above a separate Clear sale.
- Kept on purpose: the `.pos-*` rules stay unlayered. Inside `@layer components` the register's `overflow-hidden` utility would beat the phone override and stop the page scrolling on phones.

## Phase 8: Public marketing site
- Home, features, pricing, help, unsubscribe on the same tokens and logo. A bit more expressive (larger type, real product screenshots from the new admin) but no second palette.
- Done 2026-12-05: tokens, de/fr copy with real accents, localized page titles, phone nav row. Real product screenshots in the hero not added (still a coded preview).

## Phase 9: Storefront
- Storefront pages built on the same primitives, themed per tenant: the tenant's brand color overrides the `primary` token through CSS variables on the storefront root. Check what storefront theme settings exist before building.
- Done 2026-12-05: `app/[locale]/store/[storefrontCode]/layout.tsx` applies `getStorefrontThemeStyle(theme_config)`; strict `#rrggbb` only.

## Phase 10: QA and close-out
- Responsive matrix (375 / 768 / 1024 / 1440), en/de/fr pass, keyboard + axe accessibility pass, print pages (invoice, reports).
- Guardrail allow-list empty; old unused shells and CSS deleted.
- Before/after screenshot set for Mahmood.
- Done 2026-12-05: guardrail baseline empty; unused `.shadow-panel` removed; 12 admin pages + marketing + storefront fit 375 px without horizontal scroll; build passes.
- Open: no "before" set was captured in Phase 0, so only an "after" set is possible (`SHOT_SET=after npx playwright test ui-screenshots` with a test login). Print pages and a full axe pass not yet run.

## Open items to settle during implementation
- Brand accent color: decided in Phase 1 from 2-3 options shown on `/dev/ui`.
- Whether tenant/branch switching is a real feature today (Phase 3).
- A test login for the screenshot script (Rafay creates it; production DB, so a dedicated test tenant).
