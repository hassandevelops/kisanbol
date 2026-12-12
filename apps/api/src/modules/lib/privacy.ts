/**
 * Personal-data masking for anything a module returns.
 *
 * Invariant: never return a full CNIC or wallet number, and never log one.
 * A farmer's phone number is their account, so ops screens get a masked value.
 */

/** '+923001234567' -> '+92*******567'. Keeps the country code and last 3 digits. */
export function maskPhone(phone: string): string {
  const trimmed = phone.trim();
  if (trimmed.length <= 5) return '*'.repeat(trimmed.length);

  const countryCodeLength = trimmed.startsWith('+') ? 3 : 0; // e.g. +92
  const head = trimmed.slice(0, countryCodeLength);
  const digits = trimmed.slice(countryCodeLength);
  const visible = Math.min(3, Math.max(0, digits.length - 1));
  const hidden = digits.length - visible;

  return `${head}${'*'.repeat(hidden)}${digits.slice(-visible)}`;
}
