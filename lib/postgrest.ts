/**
 * Wraps user search text for an `ilike` inside a PostgREST `.or()` filter string.
 * Unquoted, a comma or bracket in the search (e.g. "Müller, AG") breaks the filter and the page errors.
 */
export function ilikeValue(term: string) {
  return `"%${term.replace(/["\\]/g, "\\$&")}%"`;
}

const PAGE_SIZE = 1000;

/**
 * Reads every row of a query. Supabase returns at most 1,000 rows per request, so a plain query silently
 * truncates large result sets (e.g. a year of POS invoices). `page` must build a fresh, stably ordered query.
 */
export async function fetchAllRows<T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: unknown }>,
) {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await page(from, from + PAGE_SIZE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) return rows;
  }
}

/** Splits ids for `.in()` filters: thousands of ids in one request exceed the URL length limit. */
export function chunk<T>(items: T[], size = 200) {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );
}
