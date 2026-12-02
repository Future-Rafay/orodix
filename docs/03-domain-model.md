# Domain Model v3

## Core entities
- Tenant
- Tenant Membership
- Branch
- User
- Item
- Item Translation
- Category
- Subcategory
- Tax Profile
- Customer
- Customer Group
- Payment Term
- Customer Item Price
- Customer Group Item Price
- Sales Document
- Sales Document Line
- Inventory Location
- Inventory Movement
- Payment
- Payment Allocation
- Reminder
- Subscription Plan
- Tenant Subscription
- Usage Counter

## Entity relationships
- One tenant has many branches, items, customers, and documents.
- One customer may belong to one customer group.
- One sales document belongs to one branch and optionally one customer.
- One sales document has many lines.
- One stock-tracked line may produce one or more inventory movements.
- One payment may allocate to one or more documents.
- One reminder belongs to one sales document.
