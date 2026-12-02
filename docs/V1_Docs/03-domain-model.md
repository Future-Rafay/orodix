# Domain Model

## Core entities
- Tenant
- TenantMembership
- Branch
- UserProfile
- Category
- Subcategory
- Item
- ItemTranslation
- UnitOfMeasure
- TaxProfile
- CustomerGroup
- Customer
- CustomerAddress
- PaymentTerm
- CustomerItemPrice
- CustomerGroupItemPrice
- DocumentNumberSequence
- DocumentTemplate
- SalesDocument
- SalesDocumentLine
- SalesDocumentStatusHistory
- InventoryLocation
- InventoryMovement
- Payment
- PaymentAllocation
- ReminderRule
- Reminder
- SubscriptionPlan
- TenantSubscription
- UsageCounter
- ActivityLog

## Sales document abstraction
Every sales record uses a shared `sales_documents` table with `document_type` and `sales_channel`.

### Active phase-1 channel
- invoice

### Reserved but schema-active
- pos
- ecommerce

## Snapshot boundary
At issue time, store snapshot JSON containing:
- customer identity and address
- item description per line
- resolved unit price and discount
- tax rate and label
- locale and template identifier
- notes/footer and payment instructions
