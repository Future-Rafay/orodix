import { beforeEach, describe, expect, it, vi } from "vitest";

const createSupabaseServerClientMock = vi.hoisted(() => vi.fn());

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: createSupabaseServerClientMock,
}));

import {
  BUSINESS_BEHAVIOR_MODULES,
  getBusinessBehaviorModule,
  getBusinessBehaviorModulesForIndustry,
  resolveBusinessBehaviorModules,
} from "@/features/business-behaviors/registry";
import {
  buildMissingTenantBehaviorRows,
  getPosBehaviorHooks,
  getRecommendedBehaviorKeysForTemplate,
} from "@/features/business-behaviors/server";

function createBehaviorSettingsClient(
  rows: Array<{ behavior_key: string; is_enabled: boolean }>,
) {
  const eqCalls: Array<{ column: string; value: unknown }> = [];

  const builder = {
    select: vi.fn(() => builder),
    eq: vi.fn((column: string, value: unknown) => {
      eqCalls.push({ column, value });
      return builder;
    }),
    order: vi.fn(() => builder),
    then: (
      resolve: (value: { data: typeof rows; error: null }) => unknown,
      reject?: (reason: unknown) => unknown,
    ) =>
      Promise.resolve({
        data: rows.filter((row) =>
          eqCalls.every((call) =>
            call.column === "is_enabled" ? row.is_enabled === call.value : true,
          ),
        ),
        error: null,
      }).then(resolve, reject),
  };

  return {
    eqCalls,
    client: {
      from: vi.fn(() => builder),
    },
  };
}

describe("Business Behavior Modules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("registers the phase 1 reusable behavior modules", () => {
    const keys = BUSINESS_BEHAVIOR_MODULES.map((module) => module.key);

    expect(keys).toEqual([
      "kitchen",
      "modifiers",
      "weighted-items",
      "serial-tracking",
      "expiry-batch",
      "warranty",
      "appointments",
      "loyalty",
      "age-restriction",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("defines localized labels, fields, hooks, reports, and config for every module", () => {
    for (const behaviorModule of BUSINESS_BEHAVIOR_MODULES) {
      expect(behaviorModule.labels.en).toBeTruthy();
      expect(behaviorModule.labels.de).toBeTruthy();
      expect(behaviorModule.labels.fr).toBeTruthy();
      expect(behaviorModule.descriptions.en).toBeTruthy();
      expect(behaviorModule.supportedIndustries.length).toBeGreaterThan(0);
      expect(behaviorModule.itemBehaviorFields?.length).toBeGreaterThan(0);
      expect(behaviorModule.posHooks).toBeDefined();
      expect(behaviorModule.reportKeys?.length).toBeGreaterThan(0);
      expect(behaviorModule.configSchema).toMatchObject({ version: 1 });
    }
  });

  it("maps industry templates to behavior modules without POS hardcoding", () => {
    expect(
      getBusinessBehaviorModulesForIndustry("restaurant-cafe").map(
        (module) => module.key,
      ),
    ).toEqual(
      expect.arrayContaining([
        "kitchen",
        "modifiers",
        "loyalty",
        "age-restriction",
      ]),
    );

    expect(
      getBusinessBehaviorModulesForIndustry("grocery-supermarket").map(
        (module) => module.key,
      ),
    ).toEqual(
      expect.arrayContaining([
        "weighted-items",
        "expiry-batch",
        "loyalty",
        "age-restriction",
      ]),
    );

    expect(
      getBusinessBehaviorModulesForIndustry("electronics").map(
        (module) => module.key,
      ),
    ).toEqual(
      expect.arrayContaining(["serial-tracking", "warranty"]),
    );

    expect(
      getBusinessBehaviorModulesForIndustry("pharmacy").map(
        (module) => module.key,
      ),
    ).toEqual(expect.arrayContaining(["expiry-batch", "age-restriction"]));

    expect(
      getBusinessBehaviorModulesForIndustry("salon").map(
        (module) => module.key,
      ),
    ).toEqual(expect.arrayContaining(["appointments"]));
  });

  it("resolves selected behavior modules and skips unknown keys", () => {
    expect(getBusinessBehaviorModule("kitchen")?.posHooks?.afterAddToCart).toContain(
      "queue_kitchen_line",
    );
    expect(
      resolveBusinessBehaviorModules([
        "kitchen",
        "unknown",
        "weighted-items",
        "kitchen",
      ]).map((module) => module.key),
    ).toEqual(["kitchen", "weighted-items"]);
  });

  it("maps templates to recommended tenant behavior keys", () => {
    expect(getRecommendedBehaviorKeysForTemplate("restaurant-cafe")).toEqual([
      "kitchen",
      "modifiers",
      "loyalty",
    ]);
    expect(getRecommendedBehaviorKeysForTemplate("grocery-supermarket")).toEqual([
      "weighted-items",
      "expiry-batch",
      "loyalty",
      "age-restriction",
    ]);
  });

  it("builds only missing tenant behavior rows for idempotent template apply", () => {
    expect(
      buildMissingTenantBehaviorRows({
        tenantId: "tenant-1",
        behaviorKeys: ["kitchen", "modifiers", "kitchen", "unknown"],
        existingBehaviorKeys: ["kitchen"],
      }),
    ).toEqual([
      {
        tenant_id: "tenant-1",
        behavior_key: "modifiers",
        is_enabled: true,
        config: {},
      },
    ]);
  });

  it("does not return disabled behavior hooks", async () => {
    const mock = createBehaviorSettingsClient([
      { behavior_key: "kitchen", is_enabled: true },
      { behavior_key: "serial-tracking", is_enabled: false },
    ]);
    createSupabaseServerClientMock.mockResolvedValue(mock.client);

    const hooks = await getPosBehaviorHooks("tenant-hooks-enabled");

    expect(mock.eqCalls).toEqual(
      expect.arrayContaining([{ column: "is_enabled", value: true }]),
    );
    expect(hooks.afterAddToCart).toContain("queue_kitchen_line");
    expect(hooks.beforeAddToCart).not.toContain("prompt_serial_or_imei");
    expect(hooks.enabledBehaviorKeys).toEqual(["kitchen"]);
  });

  it("returns empty POS runtime hooks when no behaviors are enabled", async () => {
    const mock = createBehaviorSettingsClient([]);
    createSupabaseServerClientMock.mockResolvedValue(mock.client);

    await expect(getPosBehaviorHooks("tenant-hooks-empty")).resolves.toEqual({
      beforeAddToCart: [],
      afterAddToCart: [],
      beforePayment: [],
      enabledBehaviorKeys: [],
    });
  });
});
