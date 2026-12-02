# Supabase Architecture and Environment Specification

## Services used
- Supabase Auth
- Supabase Postgres
- Supabase Storage
- Postgres RLS
- SQL functions

## Auth strategy
- email/password for phase 1
- optional invite flow later
- auth.users is source of identity
- tenant authorization is layered on top via tenant_memberships

## Storage buckets
- `tenant-assets`
- `product-media`
- `document-exports`

## Bucket path conventions
- `tenant-assets/{tenant_id}/logos/...`
- `tenant-assets/{tenant_id}/avatars/...`
- `product-media/{tenant_id}/items/{item_id}/...`
- `document-exports/{tenant_id}/invoices/{yyyy}/{mm}/...`

## Required environment variables
### Public
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `NEXT_PUBLIC_DEFAULT_LOCALE=en`
- `NEXT_PUBLIC_SUPPORTED_LOCALES=en,de,fr`

### Server-only
- `SUPABASE_SERVICE_ROLE_KEY`
- `APP_BASE_URL`
- `RESEND_API_KEY`
- `SENTRY_DSN` optional
- `POSTHOG_KEY` optional

## Security rules
- service role key only on server
- storage access tenant-scoped
- RLS on all tenant-owned tables
- no privileged writes from client
