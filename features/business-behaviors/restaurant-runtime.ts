export function isRestaurantMode(enabledBehaviors: string[] = []) {
  const enabled = new Set(enabledBehaviors);
  return (
    enabled.has("tables") ||
    enabled.has("kitchen") ||
    enabled.has("modifiers") ||
    enabled.has("combos")
  );
}
