import type {
  PromotionApplicationInput,
  PromotionApplicationResult,
  PromotionRecord,
  CouponCodeRecord,
} from "@/features/operations/types";

function roundMoney(value: number) {
  return Number(value.toFixed(2));
}

export function computeAvailableToSell(params: {
  quantityOnHand: number;
  quantityReserved: number;
  inboundExpected?: number;
}) {
  return roundMoney(params.quantityOnHand - params.quantityReserved + (params.inboundExpected ?? 0));
}

export function deriveReservationStatus(params: {
  reservedQuantity: number;
  fulfilledQuantity: number;
  releasedQuantity: number;
  expiresAt?: string | null;
  now?: string;
  canceled?: boolean;
}) {
  if (params.canceled) {
    return "canceled" as const;
  }

  const remaining = roundMoney(params.reservedQuantity - params.fulfilledQuantity - params.releasedQuantity);
  if (remaining <= 0 && params.fulfilledQuantity > 0) {
    return "fulfilled" as const;
  }

  if (remaining <= 0 && params.releasedQuantity > 0) {
    return "released" as const;
  }

  if (params.expiresAt && (params.now ?? new Date().toISOString()) > params.expiresAt) {
    return "expired" as const;
  }

  if (params.fulfilledQuantity > 0) {
    return "partially_fulfilled" as const;
  }

  return "active" as const;
}

export function deriveTransferStatus(params: {
  quantityRequested: number;
  quantitySent: number;
  quantityReceived: number;
  canceled?: boolean;
}) {
  if (params.canceled) {
    return "canceled" as const;
  }

  if (params.quantityReceived >= params.quantityRequested && params.quantitySent >= params.quantityRequested) {
    return "completed" as const;
  }

  if (params.quantityReceived > 0) {
    return "partially_received" as const;
  }

  if (params.quantitySent > 0) {
    return "in_transit" as const;
  }

  return "requested" as const;
}

export function validateTransferReceipt(params: {
  quantitySent: number;
  quantityReceived: number;
  incomingQuantity: number;
  allowOverride?: boolean;
}) {
  const nextReceived = roundMoney(params.quantityReceived + params.incomingQuantity);

  if (!params.allowOverride && nextReceived > params.quantitySent) {
    return {
      valid: false,
      nextReceived,
      message: "Cannot receive more than the quantity that has been sent.",
    };
  }

  return {
    valid: true,
    nextReceived,
    message: "",
  };
}

export function deriveReturnInventoryEffect(params: {
  quantityReturned: number;
  quantityRestocked: number;
  restockCondition: "sellable" | "damaged" | "open_box" | "quarantine";
}) {
  const sellableRestock = params.restockCondition === "sellable" ? params.quantityRestocked : 0;

  return {
    sellableRestock: roundMoney(sellableRestock),
    nonSellableQuantity: roundMoney(Math.max(params.quantityReturned - sellableRestock, 0)),
  };
}

function promotionIsActive(promotion: PromotionRecord, nowIso: string) {
  if (!promotion.is_active) {
    return false;
  }

  if (promotion.starts_at && promotion.starts_at > nowIso) {
    return false;
  }

  if (promotion.ends_at && promotion.ends_at < nowIso) {
    return false;
  }

  return true;
}

function couponIsActive(coupon: CouponCodeRecord | null | undefined, nowIso: string) {
  if (!coupon) {
    return false;
  }

  if (!coupon.is_active) {
    return false;
  }

  if (coupon.starts_at && coupon.starts_at > nowIso) {
    return false;
  }

  if (coupon.ends_at && coupon.ends_at < nowIso) {
    return false;
  }

  return true;
}

export function applyPromotions(params: {
  input: PromotionApplicationInput;
  promotions: PromotionRecord[];
  coupons?: CouponCodeRecord[];
  now?: string;
  oneCodeOnly?: boolean;
}): PromotionApplicationResult {
  const now = params.now ?? new Date().toISOString();
  const rejectedReasons: string[] = [];
  const appliedPromotionIds: string[] = [];
  let discountAmount = 0;
  let remainingSubtotal = roundMoney(params.input.subtotal);
  let appliedCouponCode: string | null = null;

  const requestedCoupon = params.input.couponCode?.trim().toUpperCase() || null;
  const availableCoupons = new Map((params.coupons ?? []).map((coupon) => [coupon.code.toUpperCase(), coupon]));

  const eligiblePromotions = params.promotions
    .filter((promotion) => promotionIsActive(promotion, now))
    .filter((promotion) => promotion.channel_scope.includes(params.input.channel))
    .sort((left, right) => left.priority - right.priority);

  for (const promotion of eligiblePromotions) {
    const config = promotion.config ?? {};
    const minSubtotal = Number(config.minSubtotal ?? 0);
    if (remainingSubtotal < minSubtotal) {
      rejectedReasons.push(`${promotion.name}: minimum subtotal not met`);
      continue;
    }

    const requiresCoupon = Boolean(config.requiresCoupon);
    let matchedCoupon: CouponCodeRecord | null = null;
    if (requiresCoupon) {
      if (!requestedCoupon) {
        rejectedReasons.push(`${promotion.name}: coupon required`);
        continue;
      }

      matchedCoupon = availableCoupons.get(requestedCoupon) ?? null;
      if (!couponIsActive(matchedCoupon, now) || matchedCoupon?.promotion_id !== promotion.id) {
        rejectedReasons.push(`${promotion.name}: coupon invalid`);
        continue;
      }

      if (params.oneCodeOnly !== false && appliedCouponCode && appliedCouponCode !== requestedCoupon) {
        rejectedReasons.push(`${promotion.name}: one-code-only mode enforced`);
        continue;
      }
    }

    if (promotion.exclusivity_mode === "exclusive" && appliedPromotionIds.length > 0) {
      rejectedReasons.push(`${promotion.name}: blocked by exclusivity`);
      continue;
    }

    const discountType = String(config.discountType ?? "fixed");
    const discountValue = Number(config.discountValue ?? 0);
    const nextDiscount =
      discountType === "percent"
        ? roundMoney(remainingSubtotal * (discountValue / 100))
        : roundMoney(discountValue);
    const boundedDiscount = roundMoney(Math.min(Math.max(nextDiscount, 0), remainingSubtotal));

    if (boundedDiscount <= 0) {
      continue;
    }

    appliedPromotionIds.push(promotion.id);
    discountAmount = roundMoney(discountAmount + boundedDiscount);
    remainingSubtotal = roundMoney(remainingSubtotal - boundedDiscount);

    if (matchedCoupon) {
      appliedCouponCode = matchedCoupon.code;
    }

    if (promotion.exclusivity_mode === "exclusive") {
      break;
    }
  }

  return {
    appliedPromotionIds,
    appliedCouponCode,
    discountAmount,
    finalSubtotal: remainingSubtotal,
    rejectedReasons,
  };
}

export function buildNotificationDeliveries(params: {
  eventKey: string;
  recipient: string | null;
  templates: Array<{ id: string; channel: "email" | "internal" | "sms" | "webhook"; is_active: boolean }>;
}) {
  return params.templates
    .filter((template) => template.is_active)
    .map((template) => ({
      channel: template.channel,
      recipient: params.recipient,
      status: "pending" as const,
      provider_reference: null,
      error_message: null,
    }));
}
