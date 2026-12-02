export type PricingScope = "customer" | "customer-group" | "item";
export type DiscountType = "percent" | "fixed";

export type FixedPriceCandidate = {
  scope: PricingScope;
  amount: number;
};

export type DiscountRule = {
  scope: Exclude<PricingScope, "item"> | "global";
  type: DiscountType;
  value: number;
  priority?: number;
  createdAt?: string;
};

export type PricingResolutionInput = {
  basePrice: number;
  fixedPrices?: FixedPriceCandidate[];
  discountRules?: DiscountRule[];
};

export type PricingResolutionResult = {
  source: PricingScope;
  startingPrice: number;
  finalPrice: number;
  appliedDiscounts: Array<DiscountRule & { amount: number }>;
};

const fixedScopePriority: Record<PricingScope, number> = {
  customer: 0,
  "customer-group": 1,
  item: 2,
};

const discountScopePriority: Record<DiscountRule["scope"], number> = {
  customer: 0,
  "customer-group": 1,
  global: 2,
};

export function resolvePrice(input: PricingResolutionInput): PricingResolutionResult {
  const fixedPrice = [...(input.fixedPrices ?? [])].sort(
    (left, right) => fixedScopePriority[left.scope] - fixedScopePriority[right.scope],
  )[0];

  const startingPrice = fixedPrice?.amount ?? input.basePrice;
  const source = fixedPrice?.scope ?? "item";

  const sortedDiscounts = [...(input.discountRules ?? [])].sort((left, right) => {
    const priorityDelta =
      (left.priority ?? Number.MAX_SAFE_INTEGER) - (right.priority ?? Number.MAX_SAFE_INTEGER);

    if (priorityDelta !== 0) {
      return priorityDelta;
    }

    const scopeDelta = discountScopePriority[left.scope] - discountScopePriority[right.scope];

    if (scopeDelta !== 0) {
      return scopeDelta;
    }

    return (left.createdAt ?? "").localeCompare(right.createdAt ?? "");
  });

  let currentPrice = startingPrice;
  const appliedDiscounts: PricingResolutionResult["appliedDiscounts"] = [];

  for (const rule of sortedDiscounts) {
    const amount = rule.type === "percent" ? currentPrice * (rule.value / 100) : rule.value;
    const boundedAmount = Math.min(Math.max(amount, 0), currentPrice);
    currentPrice = Number((currentPrice - boundedAmount).toFixed(2));
    appliedDiscounts.push({ ...rule, amount: Number(boundedAmount.toFixed(2)) });
  }

  return {
    source,
    startingPrice: Number(startingPrice.toFixed(2)),
    finalPrice: Number(currentPrice.toFixed(2)),
    appliedDiscounts,
  };
}
