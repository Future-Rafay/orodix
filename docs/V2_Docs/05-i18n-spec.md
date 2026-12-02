# 05 — i18n Spec

## Supported locales
- en
- de
- fr

## Locale sources
1. URL locale
2. user preferred locale
3. tenant default locale
4. fallback to en

## What must be localized
- navigation
- labels
- form text
- table labels
- empty states
- validation messages
- email templates
- invoice and reminder labels

## What is not translated automatically
- freeform notes entered by users
- legal names
- uploaded document contents

## DB translation tables
- category_translations
- subcategory_translations
- item_translations

## Document locale
Store `locale_code` on `sales_documents`.
Document output must render using this locale snapshot.
