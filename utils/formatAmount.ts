/**
 * HAVLOOK — Seller-facing number and timestamp presentation helpers.
 *
 * Amount responses do not include a display currency, so monetary values are
 * formatted without inventing one. These helpers only present backend values;
 * business calculations always remain server-side.
 */

export function formatCount(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  return value.toLocaleString("en-IN");
}

export function formatAmount(
  value: number | null | undefined,
  fractionDigits = 2,
): string {
  if (value === null || value === undefined) return "—";
  const digits =
    Number.isInteger(fractionDigits) && fractionDigits >= 0
      ? Math.min(fractionDigits, 8)
      : 2;

  return value.toLocaleString("en-IN", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

/**
 * Seller financial summaries are denominated in Indian rupees.
 * Keep the existing neutral formatter for values whose currency is supplied
 * separately by the API (for example, order totals).
 */
export function formatINRAmount(
  value: number | null | undefined,
  fractionDigits = 2,
): string {
  if (value === null || value === undefined) return "—";
  const digits =
    Number.isInteger(fractionDigits) && fractionDigits >= 0
      ? Math.min(fractionDigits, 8)
      : 2;

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });
}
