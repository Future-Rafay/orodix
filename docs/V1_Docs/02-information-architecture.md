# Information Architecture and Navigation

## Primary navigation groups
### Dashboard
- KPI summary
- recent invoices
- overdue reminders
- low stock snapshot

### Sales
- Invoices
- Payments
- Reminders

### Catalog
- Items
- Categories
- Subcategories

### Customers
- Customers
- Customer groups

### Inventory
- Stock on hand
- Movements
- Adjustments
- Locations

### Reports
- Sales by channel
- Sales by customer
- Sales by item
- Overdue invoices
- Tax summary
- Low stock

### Settings
- Company profile
- Users and roles
- Branches
- Taxes
- Payment terms
- Templates
- Subscription

## Entity drill-down rules
- list pages navigate to full detail pages, not drawers, for complex entities
- invoices use a dedicated editor/detail page
- items and customers support create/edit as full pages

## URL conventions
- `/[locale]/invoices`
- `/[locale]/invoices/new`
- `/[locale]/invoices/[id]`
- `/[locale]/items`
- `/[locale]/items/new`
- `/[locale]/items/[id]`
- `/[locale]/customers`
- `/[locale]/customers/new`
- `/[locale]/customers/[id]`

## Branch and tenant context
- branch selector must be persistent in top app bar
- current tenant is part of authenticated context, not route path in phase 1
- list pages default to current branch when applicable but allow branch filter if permission allows
