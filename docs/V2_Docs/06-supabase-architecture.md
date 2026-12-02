# 06 — Supabase Architecture

## Services in use
- Auth
- Postgres
- Storage
- RLS
- optionally Edge Functions later

## Auth model
- Supabase Auth for users
- app roles managed in `tenant_memberships`
- do not rely on auth roles alone for business authorization

## Storage buckets
- tenant-assets
- product-media
- document-exports

## Storage path conventions
- tenant-assets/{tenant_id}/logos/{filename}
- tenant-assets/{tenant_id}/templates/{filename}
- product-media/{tenant_id}/items/{item_id}/{filename}
- document-exports/{tenant_id}/invoices/{yyyy}/{mm}/{document_id}.pdf
- document-exports/{tenant_id}/reminders/{yyyy}/{mm}/{reminder_id}.pdf

## Bucket policy principle
A user may only access objects for tenants where they have membership.
Enforce this using storage RLS policies referencing the first path segment after bucket prefix.

## RLS best-practice notes
- index columns referenced in RLS predicates
- keep helper functions stable and minimal
- use security definer sparingly
- route sensitive workflows through controlled server actions
