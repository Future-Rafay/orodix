import { describe, expect, it } from "vitest";

import {
  applyPromotions,
  buildNotificationDeliveries,
  computeAvailableToSell,
  deriveReservationStatus,
  deriveReturnInventoryEffect,
  deriveTransferStatus,
  validateTransferReceipt,
} from "@/features/operations/server/engine";
import type { CouponCodeRecord, PromotionRecord } from "@/features/operations/types";

const basePromotion: PromotionRecord = {
  id: "promotion-1",
  tenant_id: "tenant-1",
  code: null,
  name: "Spring",
  channel_scope: ["ecommerce"],
  priority: 10,
  exclusivity_mode: "combinable",
  starts_at: null,
  ends_at: null,
  is_active: true,
  config: {
    discountType: "percent",
    discountValue: 10,
    minSubtotal: 50,
    requiresCoupon: true,
  },
  created_at: "2026-04-01T00:00:00Z",
  updated_at: "2026-04-01T00:00:00Z",
};

const baseCoupon: CouponCodeRecord = {
  id: "coupon-1",
  tenant_id: "tenant-1",
  promotion_id: "promotion-1",
  code: "SPRING10",
  usage_limit: null,
  per_customer_limit: null,
  starts_at: null,
  ends_at: null,
  is_active: true,
  created_at: "2026-04-01T00:00:00Z",
  updated_at: "2026-04-01T00:00:00Z",
};

describe("operations availability and reservations", () => {
  it("computes available-to-sell as on-hand minus active reservations", () => {
    expect(computeAvailableToSell({ quantityOnHand: 12, quantityReserved: 4 })).toBe(8);
  });

  it("derives released and fulfilled reservation states from compensating quantities", () => {
    expect(
      deriveReservationStatus({
        reservedQuantity: 5,
        fulfilledQuantity: 0,
        releasedQuantity: 5,
      }),
    ).toBe("released");

    expect(
      deriveReservationStatus({
        reservedQuantity: 5,
        fulfilledQuantity: 5,
        releasedQuantity: 0,
      }),
    ).toBe("fulfilled");
  });
});

describe("operations transfers", () => {
  it("moves transfer status through in-transit, partial receipt, and completion", () => {
    expect(deriveTransferStatus({ quantityRequested: 10, quantitySent: 3, quantityReceived: 0 })).toBe("in_transit");
    expect(deriveTransferStatus({ quantityRequested: 10, quantitySent: 10, quantityReceived: 4 })).toBe("partially_received");
    expect(deriveTransferStatus({ quantityRequested: 10, quantitySent: 10, quantityReceived: 10 })).toBe("completed");
  });

  it("rejects receiving more than sent unless an override is explicitly allowed", () => {
    expect(
      validateTransferReceipt({
        quantitySent: 3,
        quantityReceived: 2,
        incomingQuantity: 2,
      }),
    ).toMatchObject({ valid: false, nextReceived: 4 });

    expect(
      validateTransferReceipt({
        quantitySent: 3,
        quantityReceived: 2,
        incomingQuantity: 2,
        allowOverride: true,
      }),
    ).toMatchObject({ valid: true, nextReceived: 4 });
  });
});

describe("operations returns", () => {
  it("only adds sellable returns back to available stock", () => {
    expect(
      deriveReturnInventoryEffect({
        quantityReturned: 2,
        quantityRestocked: 2,
        restockCondition: "sellable",
      }),
    ).toEqual({ sellableRestock: 2, nonSellableQuantity: 0 });

    expect(
      deriveReturnInventoryEffect({
        quantityReturned: 2,
        quantityRestocked: 2,
        restockCondition: "damaged",
      }),
    ).toEqual({ sellableRestock: 0, nonSellableQuantity: 2 });
  });
});

describe("operations promotions", () => {
  it("enforces coupon validity dates and records deterministic discount output", () => {
    expect(
      applyPromotions({
        input: {
          channel: "ecommerce",
          subtotal: 100,
          couponCode: "SPRING10",
        },
        promotions: [basePromotion],
        coupons: [baseCoupon],
        now: "2026-04-23T00:00:00Z",
      }),
    ).toMatchObject({
      appliedPromotionIds: ["promotion-1"],
      appliedCouponCode: "SPRING10",
      discountAmount: 10,
      finalSubtotal: 90,
    });

    expect(
      applyPromotions({
        input: {
          channel: "ecommerce",
          subtotal: 100,
          couponCode: "SPRING10",
        },
        promotions: [basePromotion],
        coupons: [{ ...baseCoupon, ends_at: "2026-04-01T00:00:00Z" }],
        now: "2026-04-23T00:00:00Z",
      }).appliedPromotionIds,
    ).toEqual([]);
  });

  it("blocks later promotions when an exclusive promotion has been applied", () => {
    const result = applyPromotions({
      input: {
        channel: "ecommerce",
        subtotal: 100,
      },
      promotions: [
        {
          ...basePromotion,
          id: "exclusive",
          name: "Exclusive",
          priority: 1,
          exclusivity_mode: "exclusive",
          config: {
            discountType: "fixed",
            discountValue: 20,
          },
        },
        {
          ...basePromotion,
          id: "later",
          name: "Later",
          priority: 2,
          config: {
            discountType: "fixed",
            discountValue: 10,
          },
        },
      ],
      coupons: [],
    });

    expect(result.appliedPromotionIds).toEqual(["exclusive"]);
    expect(result.discountAmount).toBe(20);
  });
});

describe("operations notifications", () => {
  it("creates pending delivery rows for active templates only", () => {
    expect(
      buildNotificationDeliveries({
        eventKey: "order.created",
        recipient: "customer@example.com",
        templates: [
          { id: "template-1", channel: "email", is_active: true },
          { id: "template-2", channel: "sms", is_active: false },
        ],
      }),
    ).toEqual([
      {
        channel: "email",
        recipient: "customer@example.com",
        status: "pending",
        provider_reference: null,
        error_message: null,
      },
    ]);
  });
});
