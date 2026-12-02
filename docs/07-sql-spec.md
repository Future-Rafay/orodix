# SQL Spec v3

## Goals
- strict tenant scoping
- translation support
- channel-aware commercial data
- inventory ledger
- subscription usage counters

## Required SQL layers
1. extensions
2. enums
3. core tenancy/auth-linked tables
4. catalog tables
5. customer/pricing tables
6. sales/templates tables
7. inventory/payments/reminders tables
8. helper functions
9. RLS policies
10. storage policies
11. optional seed data

## Required helper functions
- is_tenant_member
- has_tenant_role
- has_any_tenant_role
- touch_updated_at
