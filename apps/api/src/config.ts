import { z } from "zod";

const base64Key = z
  .string()
  .refine((s) => Buffer.from(s, "base64").length === 32, "must be 32 bytes, base64-encoded");

const Env = z.object({
  DATABASE_URL: z.url(),
  PORT: z.coerce.number().int().default(3000),
  CNIC_ENC_KEY: base64Key,
  CNIC_HASH_KEY: base64Key,
  SERVICE_TOKEN: z.string().min(32),
});
export type Config = z.infer<typeof Env>;

/** Fails fast at startup with every missing/invalid variable listed. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = Env.safeParse(env);
  if (!parsed.success) {
    throw new Error(`Invalid environment:\n${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}
