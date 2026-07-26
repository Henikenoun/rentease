const currencyFormatters = new Map<string, Intl.NumberFormat>();

const compactFormatter = new Intl.NumberFormat("fr-FR", {
  notation: "compact",
  maximumFractionDigits: 1,
});

export function formatCurrency(value: number, currency = "TND"): string {
  const normalizedCurrency = /^[A-Z]{3}$/.test(currency) ? currency : "TND";
  let formatter = currencyFormatters.get(normalizedCurrency);
  if (!formatter) {
    formatter = new Intl.NumberFormat("fr-TN", {
      style: "currency",
      currency: normalizedCurrency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    });
    currencyFormatters.set(normalizedCurrency, formatter);
  }
  return formatter.format(value);
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("fr-FR", {
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatCompact(value: number): string {
  return compactFormatter.format(value);
}

export function formatDate(
  value: string | Date,
  options: Intl.DateTimeFormatOptions = { day: "2-digit", month: "short", year: "numeric" },
): string {
  return new Intl.DateTimeFormat("fr-FR", options).format(
    typeof value === "string" ? new Date(value) : value,
  );
}

export function initials(firstName: string, lastName: string): string {
  return `${firstName.trim().charAt(0)}${lastName.trim().charAt(0)}`.toUpperCase();
}
