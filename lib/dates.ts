// shortcut: every tenant uses Swiss time today; pass tenants.timezone here once tenants outside Switzerland exist.
export const DEFAULT_TIME_ZONE = "Europe/Zurich";

/** Today's date as YYYY-MM-DD in the business's time zone. toISOString() gives the UTC date, a day off around midnight. */
export function todayIn(timeZone = DEFAULT_TIME_ZONE, now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}
