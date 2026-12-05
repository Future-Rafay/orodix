"use client";

import { TILE_COLOR_DEFAULTS } from "@/features/pos/tile-color-defaults";
import { useMemo, useState, useTransition } from "react";
import type { Route } from "next";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  ArrowDown,
  ArrowUp,
  Copy,
  CreditCard,
  Folder,
  Grid3X3,
  Layers,
  MousePointer2,
  Plus,
  Save,
  Send,
  Trash2,
  Wand2,
} from "lucide-react";

import { savePosDashboardLayoutAction } from "@/features/pos/actions/pos-actions";
import type {
  CatalogCategoryRecord,
  ItemRecord,
} from "@/features/catalog/types";
import type { ProductGroupRecord } from "@/features/ecommerce/types";
import type {
  PosDashboardLayoutSchema,
  PosDashboardRegion,
  PosDashboardTile,
  PosDashboardTileGroup,
  PosTerminalRecord,
} from "@/features/pos/types";
import { getPosTileLabel } from "@/features/pos/server/engine";
import { createStarterPosLayoutSchema } from "@/features/pos/starter-layout";
import {
  getPosTileImageSource,
  getTileBackgroundColor,
  getTileImageObjectFit,
  getTileTextColor,
  isPosTileGroupVisible,
  isPosTileVisible,
} from "@/features/pos/tile-visuals";
import { Button } from "@/components/ui/button";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { BranchSummary } from "@/features/tenant/types";
import type { Locale } from "@/lib/i18n";
import { appRoutes } from "@/lib/routes";

type PosLayoutDesignerProps = {
  tenantId: string;
  branches: BranchSummary[];
  terminals: PosTerminalRecord[];
  items: ItemRecord[];
  categories: CatalogCategoryRecord[];
  productGroups: ProductGroupRecord[];
  initialLayout?: PosDashboardLayoutSchema;
  hasSavedLayouts?: boolean;
};

type Selection =
  | { type: "screen"; screenId: string }
  | { type: "tab"; tabId: string }
  | { type: "group"; screenId: string; regionId: string; groupId: string }
  | {
      type: "tile";
      screenId: string;
      regionId: string;
      groupId: string;
      tileId: string;
    };

const blankLayout: PosDashboardLayoutSchema = {
  version: 1,
  defaultScreenId: "main",
  settings: {
    tabMode: "top",
    defaultScreenId: "main",
    tileDensity: "comfortable",
    showSearchAlways: true,
    showBarcodeInputAlways: true,
  },
  tabs: [
    {
      id: "main-tab",
      label: { en: "Main", de: "Haupt", fr: "Principal" },
      icon: "home",
      targetScreenId: "main",
      sortOrder: 1,
    },
  ],
  screens: [
    {
      id: "main",
      label: { en: "Main", de: "Haupt", fr: "Principal" },
      regions: [
        {
          id: "primary-grid",
          type: "tile_grid",
          columns: 4,
          tileGroups: [
            {
              id: "quick-items",
              label: {
                en: "Quick items",
                de: "Schnellartikel",
                fr: "Articles rapides",
              },
              tiles: [],
            },
          ],
        },
      ],
    },
  ],
};

const actionOptions = [
  "pay",
  "hold_sale",
  "resume_sale",
  "clear_cart",
  "add_customer",
  "open_drawer",
  "apply_discount",
  "price_check",
  "search",
  "scan_mode",
  "open_smart_group",
  "reprint_receipt",
  "close_session",
  "manager_menu",
];

export function createSafeId(prefix: string) {
  if (
    typeof globalThis !== "undefined" &&
    globalThis.crypto &&
    typeof globalThis.crypto.randomUUID === "function"
  ) {
    return `${prefix}-${globalThis.crypto.randomUUID()}`;
  }

  return `${prefix}-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 10)}`;
}

function getLabel(
  label: { en: string; de?: string; fr?: string },
  locale: Locale,
) {
  return label[locale] || label.en;
}

function normalizeLayout(
  layout: PosDashboardLayoutSchema,
): PosDashboardLayoutSchema {
  const screens = layout.screens.map((screen) => ({
    ...screen,
    regions: screen.regions.map((region) => ({
      ...region,
      type: region.type === "tile-grid" ? "tile_grid" : region.type,
      columns: region.columns ?? 4,
      tileGroups:
        region.tileGroups ??
        (region.tiles
          ? [
              {
                id: `${region.id}-group`,
                label: { en: "Tiles", de: "Kacheln", fr: "Tuiles" },
                tiles: region.tiles,
              },
            ]
          : []),
      tiles: undefined,
    })).map((region) => ({
      ...region,
      tileGroups: (region.tileGroups ?? []).map((group) => ({
        ...group,
        isVisible: group.isVisible ?? true,
        tiles: group.tiles.map((tile) => ({
          ...tile,
          visibility: {
            isVisible: tile.visibility?.isVisible ?? true,
            hiddenReason: tile.visibility?.hiddenReason,
          },
          visual: {
            imageMode: "cover" as const,
            showImage: true,
            showLabel: true,
            showPrice: tile.showPrice ?? true,
            ...tile.visual,
          },
        })),
      })),
    })),
  }));

  return {
    ...layout,
    settings: {
      tabMode: "top",
      defaultScreenId:
        layout.settings?.defaultScreenId ??
        layout.defaultScreenId ??
        screens[0]?.id ??
        "main",
      tileDensity: "comfortable",
      showSearchAlways: true,
      showBarcodeInputAlways: true,
      ...layout.settings,
    },
    tabs: layout.tabs?.length
      ? layout.tabs
      : screens.map((screen, index) => ({
          id: `tab-${screen.id}`,
          label: screen.label,
          targetScreenId: screen.id,
          sortOrder: index + 1,
        })),
    screens,
  };
}

  function updateRegionGroups(
  region: PosDashboardRegion,
  updater: (groups: PosDashboardTileGroup[]) => PosDashboardTileGroup[],
) {
  return {
    ...region,
    tileGroups: updater(region.tileGroups ?? []),
  };
}

export function PosLayoutDesigner({
  tenantId,
  branches,
  terminals,
  items,
  categories,
  productGroups,
  initialLayout,
  hasSavedLayouts = Boolean(initialLayout),
}: PosLayoutDesignerProps) {
  const locale = useLocale() as Locale;
  const t = useTranslations("POS.designer");
  const [pendingRemoval, setPendingRemoval] = useState<{ message: string; run: () => void } | null>(null);

  function requestRemoval(message: string, run: () => void) {
    setPendingRemoval({ message, run });
  }
  const [name, setName] = useState("Default POS Layout");
  const [branchId, setBranchId] = useState<string>("");
  const [terminalId, setTerminalId] = useState<string>("");
  const [message, setMessage] = useState<string | null>(null);
  const [layout, setLayout] = useState<PosDashboardLayoutSchema>(() =>
    normalizeLayout(initialLayout ?? createStarterPosLayoutSchema()),
  );
  const [showWelcome, setShowWelcome] = useState(!hasSavedLayouts);
  const [activeScreenId, setActiveScreenId] = useState(
    layout.settings?.defaultScreenId ?? "main",
  );
  const [selection, setSelection] = useState<Selection>({
    type: "screen",
    screenId: activeScreenId,
  });
  const [draggedTile, setDraggedTile] = useState<Selection | null>(null);
  const [isPending, startTransition] = useTransition();

  const activeScreen =
    layout.screens.find((screen) => screen.id === activeScreenId) ??
    layout.screens[0];
  const selectedTile = useMemo(() => {
    if (selection.type !== "tile") return null;
    const screen = layout.screens.find(
      (entry) => entry.id === selection.screenId,
    );
    const region = screen?.regions.find(
      (entry) => entry.id === selection.regionId,
    );
    const group = region?.tileGroups?.find(
      (entry) => entry.id === selection.groupId,
    );
    return group?.tiles.find((entry) => entry.id === selection.tileId) ?? null;
  }, [layout, selection]);
  const selectedGroup = useMemo(() => {
    if (selection.type !== "group") return null;
    const screen = layout.screens.find(
      (entry) => entry.id === selection.screenId,
    );
    const region = screen?.regions.find(
      (entry) => entry.id === selection.regionId,
    );
    return (
      region?.tileGroups?.find((entry) => entry.id === selection.groupId) ??
      null
    );
  }, [layout, selection]);

  function setLabelValue(
    target: "screen" | "tab" | "tile" | "group",
    id: string,
    key: Locale,
    value: string,
  ) {
    setLayout((current) => ({
      ...current,
      tabs:
        target === "tab"
          ? current.tabs?.map((tab) =>
              tab.id === id
                ? { ...tab, label: { ...tab.label, [key]: value } }
                : tab,
            )
          : current.tabs,
      screens: current.screens.map((screen) => {
        if (target === "screen" && screen.id === id) {
          return { ...screen, label: { ...screen.label, [key]: value } };
        }

        return {
          ...screen,
          regions: screen.regions.map((region) => ({
            ...region,
            tileGroups: region.tileGroups?.map((group) => {
              if (target === "group" && group.id === id) {
                return { ...group, label: { ...group.label, [key]: value } };
              }
              if (target !== "tile") return group;
              return {
                ...group,
                tiles: group.tiles.map((tile) =>
                  tile.id === id
                    ? { ...tile, label: { ...tile.label, [key]: value } }
                    : tile,
                ),
              };
            }),
          })),
        };
      }),
    }));
  }

  function applyLayout(nextLayout: PosDashboardLayoutSchema) {
    const normalized = normalizeLayout(nextLayout);
    setLayout(normalized);
    const nextScreenId =
      normalized.settings?.defaultScreenId ?? normalized.screens[0]?.id ?? "main";
    setActiveScreenId(nextScreenId);
    setSelection({ type: "screen", screenId: nextScreenId });
  }

  function addScreen() {
    const screenId = createSafeId("screen");
    const screen = {
      id: screenId,
      label: { en: "New screen", de: "", fr: "" },
      regions: [
        {
          id: createSafeId("region"),
          type: "tile_grid" as const,
          columns: 4,
          tileGroups: [
            {
              id: createSafeId("group"),
              label: { en: "Tiles", de: "", fr: "" },
              tiles: [],
            },
          ],
        },
      ],
    };
    setLayout((current) => ({
      ...current,
      screens: [...current.screens, screen],
    }));
    setActiveScreenId(screenId);
    setSelection({ type: "screen", screenId });
  }

  function addTab() {
    const targetScreenId = activeScreen?.id ?? layout.screens[0]?.id ?? "main";
    const tab = {
      id: createSafeId("tab"),
      label: { en: "New tab", de: "", fr: "" },
      icon: "grid",
      targetScreenId,
      sortOrder: (layout.tabs?.length ?? 0) + 1,
    };
    setLayout((current) => ({
      ...current,
      tabs: [...(current.tabs ?? []), tab],
    }));
    setSelection({ type: "tab", tabId: tab.id });
  }

  function addGroup() {
    if (!activeScreen) return;
    setLayout((current) => ({
      ...current,
      screens: current.screens.map((screen) =>
        screen.id !== activeScreen.id
          ? screen
          : {
              ...screen,
              regions: screen.regions.map((region, index) =>
                index === 0
                  ? updateRegionGroups(region, (groups) => [
                      ...groups,
                      {
                        id: createSafeId("group"),
                        label: { en: "New group", de: "", fr: "" },
                        tiles: [],
                      },
                    ])
                  : region,
              ),
            },
      ),
    }));
  }

  function buildTile(tileType: PosDashboardTile["tileType"]): PosDashboardTile {
    const firstItem = items[0];
    const firstCategory = categories[0];
    const firstGroup = productGroups[0];
    return {
      id: createSafeId("tile"),
      tileType,
      label: {
        en:
          tileType === "product" && firstItem
            ? firstItem.name_translations.en || firstItem.sku
            : `${tileType} tile`,
      },
      size: "medium",
      colorToken: "slate",
      itemId: tileType === "product" ? firstItem?.id : undefined,
      categoryId: tileType === "category" ? firstCategory?.id : undefined,
      productGroupId: tileType === "collection" ? firstGroup?.id : undefined,
      targetScreenId: tileType === "navigation" ? activeScreen?.id : undefined,
      actionKey:
        tileType === "action"
          ? "search"
          : tileType === "payment"
            ? "pay"
            : undefined,
      displayMode:
        tileType === "category" || tileType === "collection"
          ? "grid"
          : undefined,
      defaultQuantity: tileType === "product" ? 1 : undefined,
      showPrice: tileType === "product" ? true : undefined,
      visual: {
        imageMode: "cover",
        showImage: true,
        showLabel: true,
        showPrice: tileType === "product" ? true : undefined,
        showStock: false,
      },
      visibility: { isVisible: true },
    };
  }

  function addTile(tileType: PosDashboardTile["tileType"], groupId?: string) {
    if (!activeScreen) return;
    const targetGroupId =
      groupId ?? activeScreen.regions[0]?.tileGroups?.[0]?.id;
    const tile = buildTile(tileType);
    setLayout((current) => ({
      ...current,
      screens: current.screens.map((screen) =>
        screen.id !== activeScreen.id
          ? screen
          : {
              ...screen,
              regions: screen.regions.map((region) =>
                updateRegionGroups(region, (groups) =>
                  groups.map((group) =>
                    group.id === targetGroupId
                      ? { ...group, tiles: [...group.tiles, tile] }
                      : group,
                  ),
                ),
              ),
            },
      ),
    }));
    setSelection({
      type: "tile",
      screenId: activeScreen.id,
      regionId: activeScreen.regions[0].id,
      groupId: targetGroupId ?? "",
      tileId: tile.id,
    });
  }

  function moveTab(tabId: string, direction: -1 | 1) {
    setLayout((current) => {
      const tabs = [...(current.tabs ?? [])].sort(
        (left, right) => left.sortOrder - right.sortOrder,
      );
      const index = tabs.findIndex((tab) => tab.id === tabId);
      const nextIndex = index + direction;
      if (index < 0 || nextIndex < 0 || nextIndex >= tabs.length)
        return current;
      const [tab] = tabs.splice(index, 1);
      tabs.splice(nextIndex, 0, tab);
      return {
        ...current,
        tabs: tabs.map((entry, order) => ({ ...entry, sortOrder: order + 1 })),
      };
    });
  }

  function dropTile(targetGroupId: string) {
    if (!draggedTile || draggedTile.type !== "tile" || !activeScreen) return;
    let movedTile: PosDashboardTile | null = null;
    setLayout((current) => {
      const screens = current.screens.map((screen) => ({
        ...screen,
        regions: screen.regions.map((region) =>
          updateRegionGroups(region, (groups) =>
            groups.map((group) => {
              if (group.id !== draggedTile.groupId) return group;
              const tiles = group.tiles.filter((tile) => {
                if (tile.id === draggedTile.tileId) {
                  movedTile = tile;
                  return false;
                }
                return true;
              });
              return { ...group, tiles };
            }),
          ),
        ),
      }));

      return {
        ...current,
        screens: screens.map((screen) =>
          screen.id !== activeScreen.id
            ? screen
            : {
                ...screen,
                regions: screen.regions.map((region) =>
                  updateRegionGroups(region, (groups) =>
                    groups.map((group) =>
                      group.id === targetGroupId && movedTile
                        ? { ...group, tiles: [...group.tiles, movedTile] }
                        : group,
                    ),
                  ),
                ),
              },
        ),
      };
    });
    setDraggedTile(null);
  }

  function updateSelectedTile(patch: Partial<PosDashboardTile>) {
    if (selection.type !== "tile") return;
    setLayout((current) => ({
      ...current,
      screens: current.screens.map((screen) =>
        screen.id !== selection.screenId
          ? screen
          : {
              ...screen,
              regions: screen.regions.map((region) =>
                region.id !== selection.regionId
                  ? region
                  : updateRegionGroups(region, (groups) =>
                      groups.map((group) =>
                        group.id !== selection.groupId
                          ? group
                          : {
                              ...group,
                              tiles: group.tiles.map((tile) =>
                                tile.id === selection.tileId
                                  ? { ...tile, ...patch }
                                  : tile,
                              ),
                            },
                      ),
                    ),
              ),
            },
      ),
    }));
  }

  function updateSelectedGroup(patch: Partial<PosDashboardTileGroup>) {
    if (selection.type !== "group") return;
    setLayout((current) => ({
      ...current,
      screens: current.screens.map((screen) =>
        screen.id !== selection.screenId
          ? screen
          : {
              ...screen,
              regions: screen.regions.map((region) =>
                region.id !== selection.regionId
                  ? region
                  : updateRegionGroups(region, (groups) =>
                      groups.map((group) =>
                        group.id === selection.groupId
                          ? { ...group, ...patch }
                          : group,
                      ),
                    ),
              ),
            },
      ),
    }));
  }

  function removeSelectedTile() {
    if (selection.type !== "tile") return;
    requestRemoval(t("confirmRemoveTile"), () => {
    setLayout((current) => ({
      ...current,
      screens: current.screens.map((screen) =>
        screen.id !== selection.screenId
          ? screen
          : {
              ...screen,
              regions: screen.regions.map((region) =>
                region.id !== selection.regionId
                  ? region
                  : updateRegionGroups(region, (groups) =>
                      groups.map((group) =>
                        group.id === selection.groupId
                          ? {
                              ...group,
                              tiles: group.tiles.filter(
                                (tile) => tile.id !== selection.tileId,
                              ),
                            }
                          : group,
                      ),
                    ),
              ),
            },
      ),
    }));
    setSelection({ type: "screen", screenId: selection.screenId });
    });
  }

  function removeSelectedGroup() {
    if (selection.type !== "group") return;
    requestRemoval(t("confirmRemoveGroup"), () => {
    setLayout((current) => ({
      ...current,
      screens: current.screens.map((screen) =>
        screen.id !== selection.screenId
          ? screen
          : {
              ...screen,
              regions: screen.regions.map((region) =>
                region.id !== selection.regionId
                  ? region
                  : updateRegionGroups(region, (groups) =>
                      groups.filter((group) => group.id !== selection.groupId),
                    ),
              ),
            },
      ),
    }));
    setSelection({ type: "screen", screenId: selection.screenId });
    });
  }

  function removeSelectedTab() {
    if (selection.type !== "tab") return;
    if ((layout.tabs?.length ?? 0) <= 1) {
      setMessage(t("needOneTab"));
      return;
    }
    requestRemoval(t("confirmRemoveTab"), () => {
    setLayout((current) => ({
      ...current,
      tabs: current.tabs
        ?.filter((tab) => tab.id !== selection.tabId)
        .map((tab, index) => ({ ...tab, sortOrder: index + 1 })),
    }));
    setSelection({ type: "screen", screenId: activeScreenId });
    });
  }

  function removeSelectedScreen() {
    if (selection.type !== "screen") return;
    if (layout.screens.length <= 1) {
      setMessage(t("needOneScreen"));
      return;
    }
    const referenced = (layout.tabs ?? []).some(
      (tab) => tab.targetScreenId === selection.screenId,
    );
    const navigationReferenced = layout.screens.some((screen) =>
      screen.regions.some((region) =>
        (region.tileGroups ?? []).some((group) =>
          group.tiles.some(
            (tile) =>
              tile.tileType === "navigation" &&
              tile.targetScreenId === selection.screenId,
          ),
        ),
      ),
    );
    if (referenced || navigationReferenced) {
      setMessage(t("screenInUse"));
      return;
    }
    requestRemoval(t("confirmRemoveScreen"), () => {
    const fallbackScreen = layout.screens.find(
      (screen) => screen.id !== selection.screenId,
    );
    setLayout((current) => ({
      ...current,
      screens: current.screens.filter(
        (screen) => screen.id !== selection.screenId,
      ),
      settings: {
        ...current.settings,
        defaultScreenId:
          current.settings?.defaultScreenId === selection.screenId
            ? fallbackScreen?.id
            : current.settings?.defaultScreenId,
      },
    }));
    if (fallbackScreen) {
      setActiveScreenId(fallbackScreen.id);
      setSelection({ type: "screen", screenId: fallbackScreen.id });
    }
    });
  }

  function saveLayout(publish: boolean) {
    startTransition(async () => {
      setMessage(null);
      const result = await savePosDashboardLayoutAction({
        locale,
        tenantId,
        values: {
          name,
          terminalId: terminalId || null,
          branchId: terminalId ? null : branchId || null,
          isDefault: !branchId && !terminalId,
          publish,
          layoutSchema: layout,
        },
      });

      if (result?.status === "error") {
        setMessage(result.message);
      } else {
        setMessage(publish ? t("published") : t("saved"));
      }
    });
  }

  const tileTypeButtons: Array<{
    type: PosDashboardTile["tileType"];
    label: string;
  }> = [
    { type: "product", label: t("tileTypes.product") },
    { type: "category", label: t("tileTypes.category") },
    { type: "collection", label: t("tileTypes.collection") },
    { type: "navigation", label: t("tileTypes.navigation") },
    { type: "action", label: t("tileTypes.action") },
    { type: "payment", label: t("tileTypes.payment") },
  ];

  return (
    <div className="space-y-4">
      {showWelcome ? (
        <Card className="border-info/30 bg-info-soft">
          <CardHeader>
            <CardTitle>{t("welcomeTitle")}</CardTitle>
            <CardDescription>{t("welcomeDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Link
              href={appRoutes.posTemplates(locale) as Route}
              className={buttonVariants()}
            >
              <Wand2 className="size-4" />
              {t("fromTemplate")}
            </Link>
            <Button
              variant="secondary"
              onClick={() => {
                applyLayout(createStarterPosLayoutSchema());
                setShowWelcome(false);
              }}
            >
              {t("useStarter")}
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                applyLayout(blankLayout);
                setShowWelcome(false);
              }}
            >
              {t("createBlank")}
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-card p-3">
        <div className="grid min-w-0 flex-1 gap-2 md:grid-cols-3">
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-label={t("layoutName")}
          />
          <Select
            value={branchId}
            onChange={(event) => setBranchId(event.target.value)}
            disabled={Boolean(terminalId)}
          >
            <option value="">{t("tenantDefault")}</option>
            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </Select>
          <Select
            value={terminalId}
            onChange={(event) => setTerminalId(event.target.value)}
          >
            <option value="">{t("noTerminalOverride")}</option>
            {terminals.map((terminal) => (
              <option key={terminal.id} value={terminal.id}>
                {terminal.name}
              </option>
            ))}
          </Select>
        </div>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            onClick={() => applyLayout(createStarterPosLayoutSchema())}
          >
            <Copy className="size-4" />
            {t("createFromStarter")}
          </Button>
          <Button
            variant="outline"
            disabled={isPending}
            onClick={() => saveLayout(false)}
          >
            <Save className="size-4" />
            {isPending ? t("saving") : t("saveDraft")}
          </Button>
          <Button disabled={isPending} onClick={() => saveLayout(true)}>
            <Send className="size-4" />
            {t("publish")}
          </Button>
        </div>
      </div>

      {message ? (
        <p className="text-sm text-danger">{message}</p>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[280px_1fr_320px]">
        <Card>
          <CardHeader>
            <CardTitle>{t("structure")}</CardTitle>
            <CardDescription>{t("structureDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Button size="sm" onClick={addTab}>
                <Plus className="size-4" />
                {t("addTab")}
              </Button>
              <Button size="sm" variant="secondary" onClick={addScreen}>
                <Plus className="size-4" />
                {t("addScreen")}
              </Button>
            </div>
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase text-muted-foreground">
                {t("tabs")}
              </div>
              {(layout.tabs ?? [])
                .sort((left, right) => left.sortOrder - right.sortOrder)
                .map((tab) => (
                  <div key={tab.id} className="flex items-center gap-1">
                    <button
                      type="button"
                      className="flex-1 rounded-lg border border-border px-3 py-2 text-left text-sm"
                      onClick={() => {
                        setActiveScreenId(tab.targetScreenId);
                        setSelection({ type: "tab", tabId: tab.id });
                      }}
                    >
                      {getLabel(tab.label, locale)}
                    </button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => moveTab(tab.id, -1)}
                    >
                      <ArrowUp className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => moveTab(tab.id, 1)}
                    >
                      <ArrowDown className="size-4" />
                    </Button>
                  </div>
                ))}
            </div>
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase text-muted-foreground">
                {t("screens")}
              </div>
              {layout.screens.map((screen) => (
                <button
                  key={screen.id}
                  type="button"
                  className={`flex w-full items-center gap-2 rounded-lg border px-3 py-2 text-left text-sm ${screen.id === activeScreenId ? "border-primary bg-muted" : "border-border"}`}
                  onClick={() => {
                    setActiveScreenId(screen.id);
                    setSelection({ type: "screen", screenId: screen.id });
                  }}
                >
                  <Layers className="size-4" />
                  {getLabel(screen.label, locale)}
                </button>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              {activeScreen ? getLabel(activeScreen.label, locale) : "Canvas"}
            </CardTitle>
            <CardDescription>
              {t("cashierPreview")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {tileTypeButtons.map((entry) => (
                <Button
                  key={entry.type}
                  variant="secondary"
                  size="sm"
                  onClick={() => addTile(entry.type)}
                >
                  <Plus className="size-4" />
                  {entry.label}
                </Button>
              ))}
              <Button variant="outline" size="sm" onClick={addGroup}>
                <Folder className="size-4" />
                {t("addGroup")}
              </Button>
            </div>

            <div className="rounded-md border border-dashed border-border p-3">
              <div className="mb-3 grid gap-3 md:grid-cols-[1fr_220px]">
                <div className="rounded-lg bg-muted px-3 py-2 text-sm">
                  {t("searchProducts")}
                </div>
                <div className="rounded-lg bg-muted px-3 py-2 text-sm">
                  {t("barcodeInput")}
                </div>
              </div>
              {activeScreen?.regions.map((region) => (
                <div key={region.id} className="space-y-4">
                  {(region.tileGroups ?? []).map((group) => (
                    <div
                      key={group.id}
                      className={`rounded-md border p-3 ${isPosTileGroupVisible(group) ? "" : "opacity-55"}`}
                      style={{
                        backgroundColor: group.visual?.backgroundColor,
                        color: group.visual?.textColor,
                        borderColor: group.visual?.borderColor ?? "var(--border)",
                      }}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={() => dropTile(group.id)}
                    >
                      <div className="mb-3 flex items-center justify-between">
                        <button
                          type="button"
                          className="text-sm font-semibold"
                          onClick={() =>
                            setSelection({
                              type: "group",
                              screenId: activeScreen.id,
                              regionId: region.id,
                              groupId: group.id,
                            })
                          }
                        >
                          {getLabel(group.label, locale)}
                        </button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => addTile("product", group.id)}
                        >
                          <Grid3X3 className="size-4" />
                          {t("addTile")}
                        </Button>
                      </div>
                      <div
                        className="grid gap-3"
                        style={{
                          gridTemplateColumns: `repeat(${region.columns ?? activeScreen.defaultColumns ?? 4}, minmax(0, 1fr))`,
                        }}
                      >
                        {group.tiles.map((tile) => {
                          const item = tile.itemId
                            ? items.find((entry) => entry.id === tile.itemId)
                            : null;
                          const imageSource = getPosTileImageSource({
                            tile,
                            item,
                          });

                          return (
                            <button
                              key={tile.id}
                              type="button"
                              draggable
                              onDragStart={() =>
                                setDraggedTile({
                                  type: "tile",
                                  screenId: activeScreen.id,
                                  regionId: region.id,
                                  groupId: group.id,
                                  tileId: tile.id,
                                })
                              }
                              onClick={() =>
                                setSelection({
                                  type: "tile",
                                  screenId: activeScreen.id,
                                  regionId: region.id,
                                  groupId: group.id,
                                  tileId: tile.id,
                                })
                              }
                              className={`relative min-h-24 overflow-hidden rounded-lg border border-border p-3 text-left shadow-sm ${isPosTileVisible(tile) ? "" : "opacity-45 ring-2 ring-dashed ring-border"}`}
                              style={{
                                backgroundColor: getTileBackgroundColor(tile),
                                color: getTileTextColor(tile),
                              }}
                            >
                              {imageSource ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  alt=""
                                  src={imageSource}
                                  className="absolute inset-0 size-full opacity-70"
                                  style={{
                                    objectFit: getTileImageObjectFit(tile),
                                  }}
                                />
                              ) : null}
                              <div className="relative rounded-lg bg-black/30 p-2 text-white">
                                <div className="flex items-center gap-2 text-xs uppercase">
                                  {tile.tileType === "payment" ? (
                                    <CreditCard className="size-3" />
                                  ) : (
                                    <MousePointer2 className="size-3" />
                                  )}
                                  {t(`tileTypes.${tile.tileType}`)}
                                  {!isPosTileVisible(tile) ? " hidden" : ""}
                                </div>
                                {tile.visual?.showLabel === false ? null : (
                                  <div className="mt-2 font-semibold">
                                    {getPosTileLabel(tile, locale)}
                                  </div>
                                )}
                              </div>
                            </button>
                          );
                        })}
                        {group.tiles.length === 0 ? (
                          <div className="col-span-full rounded-lg border border-dashed border-border bg-muted px-4 py-6 text-sm text-muted-foreground">
                            {t("emptyGroup")}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t("properties")}</CardTitle>
            <CardDescription>
              {t("propertiesDescription")}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {selection.type === "screen" ? (
              <>
                <div className="text-sm font-medium">{t("screenLabels")}</div>
                {(["en", "de", "fr"] as Locale[]).map((key) => {
                  const screen = layout.screens.find(
                    (entry) => entry.id === selection.screenId,
                  );
                  return (
                    <Input
                      key={key}
                      value={screen?.label[key] ?? ""}
                      onChange={(event) =>
                        setLabelValue(
                          "screen",
                          selection.screenId,
                          key,
                          event.target.value,
                        )
                      }
                      placeholder={key.toUpperCase()}
                    />
                  );
                })}
                <Button
                  variant="secondary"
                  onClick={() =>
                    setLayout((current) => ({
                      ...current,
                      defaultScreenId: selection.screenId,
                      settings: {
                        ...current.settings,
                        defaultScreenId: selection.screenId,
                      },
                    }))
                  }
                >
                  {t("setDefaultScreen")}
                </Button>
                <Button
                  variant="outline"
                  className="text-danger hover:bg-danger-soft hover:text-danger"
                  onClick={removeSelectedScreen}
                >
                  <Trash2 className="size-4" />
                  {t("removeScreen")}
                </Button>
              </>
            ) : null}

            {selection.type === "tab" ? (
              <>
                <div className="text-sm font-medium">{t("tabLabels")}</div>
                {(["en", "de", "fr"] as Locale[]).map((key) => {
                  const tab = layout.tabs?.find(
                    (entry) => entry.id === selection.tabId,
                  );
                  return (
                    <Input
                      key={key}
                      value={tab?.label[key] ?? ""}
                      onChange={(event) =>
                        setLabelValue(
                          "tab",
                          selection.tabId,
                          key,
                          event.target.value,
                        )
                      }
                      placeholder={key.toUpperCase()}
                    />
                  );
                })}
                <Select
                  value={
                    layout.tabs?.find((entry) => entry.id === selection.tabId)
                      ?.targetScreenId ?? ""
                  }
                  onChange={(event) =>
                    setLayout((current) => ({
                      ...current,
                      tabs: current.tabs?.map((tab) =>
                        tab.id === selection.tabId
                          ? { ...tab, targetScreenId: event.target.value }
                          : tab,
                      ),
                    }))
                  }
                >
                  {layout.screens.map((screen) => (
                    <option key={screen.id} value={screen.id}>
                      {getLabel(screen.label, locale)}
                    </option>
                  ))}
                </Select>
                <Button
                  variant="outline"
                  className="text-danger hover:bg-danger-soft hover:text-danger"
                  onClick={removeSelectedTab}
                >
                  <Trash2 className="size-4" />
                  {t("removeTab")}
                </Button>
              </>
            ) : null}

            {selection.type === "group" && selectedGroup ? (
              <>
                <div className="text-sm font-medium">{t("groupLabels")}</div>
                {(["en", "de", "fr"] as Locale[]).map((key) => (
                  <Input
                    key={key}
                    value={selectedGroup.label[key] ?? ""}
                    onChange={(event) =>
                      setLabelValue(
                        "group",
                        selectedGroup.id,
                        key,
                        event.target.value,
                      )
                    }
                    placeholder={key.toUpperCase()}
                  />
                ))}
                <div className="grid grid-cols-3 gap-2">
                  <Input
                    type="color"
                    value={selectedGroup.visual?.backgroundColor ?? TILE_COLOR_DEFAULTS.groupBackground}
                    onChange={(event) =>
                      updateSelectedGroup({
                        visual: {
                          ...selectedGroup.visual,
                          backgroundColor: event.target.value,
                        },
                      })
                    }
                    aria-label={t("groupBackground")}
                  />
                  <Input
                    type="color"
                    value={selectedGroup.visual?.textColor ?? TILE_COLOR_DEFAULTS.groupText}
                    onChange={(event) =>
                      updateSelectedGroup({
                        visual: {
                          ...selectedGroup.visual,
                          textColor: event.target.value,
                        },
                      })
                    }
                    aria-label={t("groupText")}
                  />
                  <Input
                    type="color"
                    value={selectedGroup.visual?.borderColor ?? TILE_COLOR_DEFAULTS.groupBorder}
                    onChange={(event) =>
                      updateSelectedGroup({
                        visual: {
                          ...selectedGroup.visual,
                          borderColor: event.target.value,
                        },
                      })
                    }
                    aria-label={t("groupBorder")}
                  />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={selectedGroup.isVisible !== false}
                    onChange={(event) =>
                      updateSelectedGroup({ isVisible: event.target.checked })
                    }
                  />
                  {t("groupVisible")}
                </label>
                <Button
                  variant="outline"
                  className="text-danger hover:bg-danger-soft hover:text-danger"
                  onClick={removeSelectedGroup}
                >
                  <Trash2 className="size-4" />
                  {t("removeGroup")}
                </Button>
              </>
            ) : null}

            {selection.type === "tile" && selectedTile ? (
              <>
                <div className="text-sm font-medium">{t("tileLabels")}</div>
                {(["en", "de", "fr"] as Locale[]).map((key) => (
                  <Input
                    key={key}
                    value={selectedTile.label[key] ?? ""}
                    onChange={(event) =>
                      setLabelValue(
                        "tile",
                        selectedTile.id,
                        key,
                        event.target.value,
                      )
                    }
                    placeholder={key.toUpperCase()}
                  />
                ))}
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    type="color"
                    value={
                      selectedTile.visual?.backgroundColor ??
                      getTileBackgroundColor(selectedTile)
                    }
                    onChange={(event) =>
                      updateSelectedTile({
                        visual: {
                          ...selectedTile.visual,
                          backgroundColor: event.target.value,
                        },
                      })
                    }
                    aria-label={t("tileBackground")}
                  />
                  <Input
                    type="color"
                    value={selectedTile.visual?.textColor ?? TILE_COLOR_DEFAULTS.tileText}
                    onChange={(event) =>
                      updateSelectedTile({
                        visual: {
                          ...selectedTile.visual,
                          textColor: event.target.value,
                        },
                      })
                    }
                    aria-label={t("tileText")}
                  />
                </div>
                <Input
                  value={selectedTile.visual?.imageUrl ?? ""}
                  onChange={(event) =>
                    updateSelectedTile({
                      visual: {
                        ...selectedTile.visual,
                        imageUrl: event.target.value,
                      },
                    })
                  }
                  placeholder={t("imageUrl")}
                />
                <Input
                  value={selectedTile.visual?.icon ?? selectedTile.icon ?? ""}
                  onChange={(event) =>
                    updateSelectedTile({
                      icon: event.target.value,
                      visual: {
                        ...selectedTile.visual,
                        icon: event.target.value,
                      },
                    })
                  }
                  placeholder={t("iconName")}
                />
                <Select
                  value={selectedTile.visual?.imageMode ?? "cover"}
                  onChange={(event) =>
                    updateSelectedTile({
                      visual: {
                        ...selectedTile.visual,
                        imageMode: event.target.value as
                          | "cover"
                          | "contain"
                          | "icon"
                          | "none",
                      },
                    })
                  }
                >
                  <option value="cover">{t("imageCover")}</option>
                  <option value="contain">{t("imageContain")}</option>
                  <option value="icon">{t("iconImage")}</option>
                  <option value="none">{t("noImage")}</option>
                </Select>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {[
                    ["visible", selectedTile.visibility?.isVisible !== false],
                    ["showLabel", selectedTile.visual?.showLabel !== false],
                    ["showImage", selectedTile.visual?.showImage !== false],
                    ["showPrice", selectedTile.visual?.showPrice !== false],
                    ["showStock", Boolean(selectedTile.visual?.showStock)],
                  ].map(([label, checked]) => (
                    <label key={String(label)} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={Boolean(checked)}
                        onChange={(event) => {
                          if (label === "visible") {
                            updateSelectedTile({
                              visibility: {
                                ...selectedTile.visibility,
                                isVisible: event.target.checked,
                              },
                            });
                          } else {
                            const key = label as "showLabel" | "showImage" | "showPrice" | "showStock";
                            updateSelectedTile({
                              visual: {
                                ...selectedTile.visual,
                                [key]: event.target.checked,
                              },
                              showPrice:
                                key === "showPrice"
                                  ? event.target.checked
                                  : selectedTile.showPrice,
                            });
                          }
                        }}
                      />
                      {t(`toggles.${String(label)}`)}
                    </label>
                  ))}
                </div>
                {selectedTile.visibility?.isVisible === false ? (
                  <Input
                    value={selectedTile.visibility.hiddenReason ?? ""}
                    onChange={(event) =>
                      updateSelectedTile({
                        visibility: {
                          ...selectedTile.visibility,
                          isVisible: false,
                          hiddenReason: event.target.value,
                        },
                      })
                    }
                    placeholder={t("hiddenReason")}
                  />
                ) : null}
                <Select
                  value={selectedTile.size}
                  onChange={(event) =>
                    updateSelectedTile({
                      size: event.target.value as PosDashboardTile["size"],
                    })
                  }
                >
                  <option value="small">{t("sizes.small")}</option>
                  <option value="medium">{t("sizes.medium")}</option>
                  <option value="large">{t("sizes.large")}</option>
                  <option value="wide">{t("sizes.wide")}</option>
                </Select>
                {selectedTile.tileType === "product" ? (
                  <Select
                    value={selectedTile.itemId ?? ""}
                    onChange={(event) =>
                      updateSelectedTile({ itemId: event.target.value })
                    }
                  >
                    {items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.sku} -{" "}
                        {item.name_translations[locale] ||
                          item.name_translations.en}
                      </option>
                    ))}
                  </Select>
                ) : null}
                {selectedTile.tileType === "category" ? (
                  <Select
                    value={selectedTile.categoryId ?? ""}
                    onChange={(event) =>
                      updateSelectedTile({ categoryId: event.target.value })
                    }
                  >
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name_translations[locale] ||
                          category.name_translations.en ||
                          category.code}
                      </option>
                    ))}
                  </Select>
                ) : null}
                {selectedTile.tileType === "collection" ? (
                  <Select
                    value={selectedTile.productGroupId ?? ""}
                    onChange={(event) =>
                      updateSelectedTile({ productGroupId: event.target.value })
                    }
                  >
                    {productGroups.map((group) => (
                      <option key={group.id} value={group.id}>
                        {group.name}
                      </option>
                    ))}
                  </Select>
                ) : null}
                {selectedTile.tileType === "navigation" ? (
                  <Select
                    value={selectedTile.targetScreenId ?? ""}
                    onChange={(event) =>
                      updateSelectedTile({ targetScreenId: event.target.value })
                    }
                  >
                    {layout.screens.map((screen) => (
                      <option key={screen.id} value={screen.id}>
                        {getLabel(screen.label, locale)}
                      </option>
                    ))}
                  </Select>
                ) : null}
                {selectedTile.tileType === "action" ||
                selectedTile.tileType === "payment" ? (
                  <Select
                    value={selectedTile.actionKey ?? ""}
                    onChange={(event) =>
                      updateSelectedTile({ actionKey: event.target.value })
                    }
                  >
                    {actionOptions.map((action) => (
                      <option key={action} value={action}>
                        {action}
                      </option>
                    ))}
                  </Select>
                ) : null}
                <Button
                  variant="outline"
                  className="text-danger hover:bg-danger-soft hover:text-danger"
                  onClick={removeSelectedTile}
                >
                  <Trash2 className="size-4" />
                  {t("removeTile")}
                </Button>
              </>
            ) : null}
          </CardContent>
        </Card>
      </div>
      <AlertDialog open={pendingRemoval !== null} onOpenChange={(open) => { if (!open) setPendingRemoval(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("confirmTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{pendingRemoval?.message}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => { pendingRemoval?.run(); setPendingRemoval(null); }}>{t("remove")}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
