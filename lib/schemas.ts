import { z } from "zod";

/**
 * An optional number >= 0 from a form field. An empty field means "not set", not 0: z.coerce turns "" into 0,
 * which saved an empty customer fixed price as CHF 0 (items then sold for free).
 */
export const optionalNonNegativeNumber = z.preprocess(
  (value) => (value === "" || value === null ? undefined : value),
  z.union([z.coerce.number().min(0), z.nan()]).optional(),
).optional();
