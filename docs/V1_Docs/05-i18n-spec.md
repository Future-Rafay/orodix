# Multilingual Support Specification

## Supported locales
- en
- de
- fr

## Scope
### Localized via message files
- navigation
- buttons
- labels
- validation messages
- status labels
- empty states
- page copy

### Localized via database translation tables
- category names
- subcategory names
- item name and description
- template labels later where needed

### Snapshotted at document issue time
- document locale
- customer-facing labels
- footer text
- tax labels used on document

## UX behavior
- app opens in user preferred locale if available, otherwise tenant default
- language switcher changes route locale
- customer preferred locale should prefill invoice locale
- invoice locale can be manually overridden before issue

## Formatting rules
- use locale-aware date formatting
- use locale-aware number and currency formatting in UI
- document PDFs and emails use document locale, not current UI locale if different

## Translation file structure
- `messages/en.json`
- `messages/de.json`
- `messages/fr.json`

## Namespace conventions
- common
- nav
- auth
- items
- customers
- invoices
- payments
- reminders
- reports
- settings
- errors
