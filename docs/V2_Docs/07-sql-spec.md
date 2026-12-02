# 07 — SQL Spec

## Required SQL artifacts
- enums
- core tables
- indexes
- helper functions
- RLS policies
- optional views
- seed data for local/dev

## Core tables
- tenants
- tenant_memberships
- branches
- units_of_measure
- categories
- category_translations
- subcategories
- subcategory_translations
- tax_profiles
- items
- item_translations
- customer_groups
- payment_terms
- customers
- customer_addresses
- customer_item_prices
- customer_group_item_prices
- document_number_sequences
- document_templates
- sales_documents
- sales_document_lines
- sales_document_status_history
- inventory_locations
- inventory_movements
- payments
- payment_allocations
- reminder_rules
- reminders
- subscription_plans
- tenant_subscriptions
- usage_counters
- activity_log

## Required functions
- is_tenant_member(uuid)
- has_tenant_role(uuid, app_role)
- has_any_tenant_role(uuid, app_role[])
- touch_updated_at()
- optional helper for parsing tenant id from storage path later

## Required views
- stock_on_hand
- optional overdue_invoices
