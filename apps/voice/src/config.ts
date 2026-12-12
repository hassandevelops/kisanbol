import { z } from "zod";

const Env = z.object({
  PORT: z.coerce.number().int().default(3100),
  API_URL: z.url(),
  SERVICE_TOKEN: z.string().min(32),
  // Local model servers (MODELS.md). Optional until the pipeline replaces the browser simulator's STT/TTS.
  LLM_URL: z.url().optional(),
  LLM_MODEL: z.string().min(1).optional(),
  STT_URL: z.url().optional(),
  TTS_URL: z.url().optional(),
});
export type Config = z.infer<typeof Env>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = Env.safeParse(env);
  if (!parsed.success) throw new Error(`Invalid environment:\n${z.prettifyError(parsed.error)}`);
  return parsed.data;
}
