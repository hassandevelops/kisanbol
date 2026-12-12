import { z } from "zod";

/** Normalises Pakistani mobile numbers (03xx..., 923xx..., +92 3xx...) to E.164 (+923xxxxxxxxx). Returns null if invalid. */
export function normalizePkMobile(input: string): string | null {
  const digits = input.replace(/[\s\-()]/g, "").replace(/^\+/, "");
  const national = digits.startsWith("92") ? digits.slice(2) : digits.startsWith("0") ? digits.slice(1) : digits;
  return /^3\d{9}$/.test(national) ? `+92${national}` : null;
}

export const PkMobile = z
  .string()
  .transform((s, ctx) => {
    const e164 = normalizePkMobile(s);
    if (!e164) {
      ctx.addIssue({ code: "custom", message: "Not a Pakistani mobile number" });
      return z.NEVER;
    }
    return e164;
  });

/** CNIC as 13 digits, dashes optional (12345-1234567-1). Output is digits only. */
export const Cnic = z
  .string()
  .transform((s) => s.replace(/-/g, ""))
  .pipe(z.string().regex(/^\d{13}$/, "CNIC must be 13 digits"));

/** Shown to apps instead of the CNIC: 12345-*******-1 */
export const maskCnic = (digits: string) => `${digits.slice(0, 5)}-*******-${digits.slice(12)}`;
