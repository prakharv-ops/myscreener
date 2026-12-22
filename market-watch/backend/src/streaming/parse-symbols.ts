/** Validates untrusted `{ symbols: string[] }`. Returns a de-duplicated list, or null if malformed. */
export function parseSymbols(data: unknown): string[] | null {
  if (typeof data !== 'object' || data === null) return null;
  const { symbols } = data as { symbols?: unknown };
  if (!Array.isArray(symbols) || !symbols.every((symbol) => typeof symbol === 'string')) return null;
  return [...new Set(symbols as string[])];
}
