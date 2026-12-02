import type { CatalogCategoryRecord, ItemRecord } from "@/features/catalog/types";
import type {
  PosDashboardTile,
  PosDashboardTileGroup,
} from "@/features/pos/types";

const tilePalette = [
  "#334155",
  "#2563eb",
  "#059669",
  "#d97706",
  "#e11d48",
  "#7c3aed",
  "#0891b2",
  "#ea580c",
];

export function getStableTileColor(seed: string) {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) {
    hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  }

  return tilePalette[hash % tilePalette.length];
}

export function isPosTileVisible(tile: PosDashboardTile) {
  return tile.visibility?.isVisible !== false;
}

export function isPosTileGroupVisible(group: PosDashboardTileGroup) {
  return group.isVisible !== false;
}

export function getTileBackgroundColor(tile: PosDashboardTile) {
  return (
    tile.visual?.backgroundColor ||
    getStableTileColor(
      tile.itemId ||
        tile.categoryId ||
        tile.productGroupId ||
        tile.actionKey ||
        tile.id,
    )
  );
}

export function getTileTextColor(tile: PosDashboardTile) {
  return tile.visual?.textColor || "#ffffff";
}

export function getBrowserImageSource(path: string | null | undefined) {
  if (!path) return null;
  if (
    path.startsWith("http://") ||
    path.startsWith("https://") ||
    path.startsWith("/")
  ) {
    return path;
  }

  return null;
}

export function getCategoryImageSource(
  category: CatalogCategoryRecord | null | undefined,
) {
  const imageCarrier = category as
    | (CatalogCategoryRecord & {
        image_path?: string | null;
        image_url?: string | null;
      })
    | null
    | undefined;

  return (
    getBrowserImageSource(imageCarrier?.image_path) ??
    getBrowserImageSource(imageCarrier?.image_url) ??
    null
  );
}

export function getPosTileImageSource(params: {
  tile: PosDashboardTile;
  item?: ItemRecord | null;
  category?: CatalogCategoryRecord | null;
}) {
  if (params.tile.visual?.imageMode === "none") return null;
  if (params.tile.visual?.showImage === false) return null;

  return (
    getBrowserImageSource(params.tile.visual?.imageUrl) ??
    getBrowserImageSource(params.item?.image_path) ??
    getCategoryImageSource(params.category) ??
    null
  );
}

export function getTileImageObjectFit(tile: PosDashboardTile) {
  return tile.visual?.imageMode === "contain" ||
    tile.visual?.imageMode === "icon"
    ? "contain"
    : "cover";
}
