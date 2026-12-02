# Supabase Architecture v3

## Services used
- Auth
- Postgres
- Storage
- RLS
- Edge Functions optional later

## Auth model
- Supabase Auth manages identity
- App tables store tenant membership and business authorization

## Storage
Buckets:
- tenant-assets
- product-media
- document-exports

Path convention:
- tenant-assets/{tenant_id}/logos/{filename}
- product-media/{tenant_id}/items/{item_id}/{filename}
- document-exports/{tenant_id}/invoices/{year}/{month}/{filename}

## RLS model
- Tenant-owned tables filter by tenant membership
- Sensitive mutations restricted by role helpers
- Issuance/payment/stock posting should run through server-side actions or RPCs

## Environment variables
- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY
- SUPABASE_SERVICE_ROLE_KEY
- APP_BASE_URL
- RESEND_API_KEY
- PDF_SERVICE_URL optional
- SENTRY_DSN optional
