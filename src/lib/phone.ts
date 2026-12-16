/**
 * The number without spaces and punctuation, or null if it can't be a real one. The quiz and the server both use this.
 * 10 digits or more, or 8 or more with a + country code, because some countries have short numbers.
 */
export function cleanPhone(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const n = raw.replace(/[\s().-]/g, "");
  if (!/^(?:\+\d{8,15}|\d{10,15})$/.test(n)) return null;
  return /^\+?(\d)\1+$/.test(n) ? null : n; // 0000000000
}
