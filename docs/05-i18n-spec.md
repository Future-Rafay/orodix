# Multilingual Spec v3

## Supported locales
- en
- de
- fr

## Locale behavior
- Route locale controls UI language
- Tenant default locale is fallback
- Customer preferred locale can prefill document locale
- Issued document stores `locale_code` snapshot

## Translation file structure
- common
- nav
- auth
- dashboard
- items
- customers
- invoices
- payments
- reminders
- reports
- settings
- subscription
- validation

## Entity translation strategy
Use DB tables for item/category/subcategory translations.
Do not use unstructured JSON blobs for translated entity labels in phase 1.

## Formatting
Use locale-aware date and currency formatting in all screens and documents.
