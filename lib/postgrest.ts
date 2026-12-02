/**
 * Wraps user search text for an `ilike` inside a PostgREST `.or()` filter string.
 * Unquoted, a comma or bracket in the search (e.g. "Müller, AG") breaks the filter and the page errors.
 */
export function ilikeValue(term: string) {
  return `"%${term.replace(/["\\]/g, "\\$&")}%"`;
}
