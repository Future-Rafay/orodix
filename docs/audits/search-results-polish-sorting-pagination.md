# Search Results Polish, Sorting, And Pagination Audit

Date: 2026-06-18

## Scope Found In This Checkout

The requested vehicle listing surface is not present in this workspace. There is no `GET /api/listings`, `SupabaseService`, vehicle `makeId` / `modelId`, mileage, saved listings, views/favorites counts, deal labels, or listing-card heart behavior in the local code.

The implemented polish therefore targets the existing public storefront search route:

- `/[locale]/store/[storefrontCode]`
- `/[locale]/store/[storefrontCode]/search`

## Sorting Behavior

Storefront catalog sorting is handled in `features/ecommerce/server/repository.ts`.

- `featured` and `newest` use featured rank first, then publication sort order, then title and publication id for deterministic ordering.
- `price_low_high` sorts by numeric product price ascending.
- `price_high_low` sorts by numeric product price descending.
- Legacy values `price-asc` and `price-desc` are still accepted.
- Secondary ordering is deterministic through featured rank, sort order, title, and publication id.

Vehicle-only requested sorts are not implemented because their source fields do not exist in this checkout:

- `lowest_mileage`
- `newest_model_year`
- `most_viewed`
- `most_liked`
- `good_deals_first`

## Exact-Filter No-Result Behavior

No vehicle make/model filters exist in this checkout, so no make/model fallback behavior was changed.

For storefront product search, the main result set remains strict for the supplied search text and stock filter. No unrelated fallback products are mixed into the main results. Empty results show a separate empty state.

## Page Size Behavior

Allowed page sizes:

- 20
- 40
- 60
- 100

The default is 20. Invalid limits are safely normalized to 20. The selected page size is stored in `sessionStorage` under `orodix-storefront-search-page-size` by the search controls and reused on future submissions from the page. Changing page size resets to page 1.

## Pagination Behavior

The catalog response now returns:

- `total`
- `page`
- `limit`
- `totalPages`
- `hasMore`

The UI renders:

- First
- Previous
- Page indicator
- Next
- Last

First and Previous are disabled on page 1. Next is disabled when `hasMore` is false. Last is disabled when already on the last page or only one page exists.

## Badge Styling Rules

This checkout does not have vehicle `NEW`, `USED`, `Negotiable`, seller type, condition, accident, inspected, sponsored, or save-heart card badges.

For storefront product cards:

- Featured publications show `Featured` / localized equivalent.
- Public card text does not use `Sponsored`.
- Custom publication badge labels remain visible with a subdued green badge style.
- Badges are capped by the existing card structure to avoid crowding.

## UX Polish

- Search/apply form targets `#results` so submit lands at the result section.
- Sort and stock changes submit the form and reset to page 1.
- Product title and product content panel link to the product detail page with accessible labels.
- The product grid uses 4 columns on very wide screens, 3 on large desktop, 2 on tablet, and 1 on mobile.
- Empty state is shown when no exact storefront catalog results match.

## Manual Test Checklist

- Sort price low to high.
- Sort price high to low.
- Sort featured/default.
- Search with results.
- Search with no results; confirm main results empty and empty state is shown.
- Page size 20/40/60/100 works and persists in session.
- First/Previous/Next/Last work.
- Featured badge is visible and does not say Sponsored.
- Clicking product title opens detail.
- Clicking product content panel opens detail.
- Pressing Search scrolls to results.
- Mobile layout works.

Vehicle-only checklist items remain blocked until the vehicle listing module exists in this checkout:

- Sort newest/model year/mileage/views/likes/good deals.
- Select make + model with and without results.
- NEW/USED, Negotiable, Dealer/Garage/Individual, condition, accident, inspected/verified badges.
- Heart/save button placement and optimistic save behavior.
- Clicking heart does not open detail.
- AI search scroll behavior.
