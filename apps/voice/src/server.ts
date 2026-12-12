import Fastify from "fastify";
import type { AgentApi } from "./api-client";
import { simulatorRoutes } from "./simulator";

export async function buildServer(opts: { api?: AgentApi; logger?: boolean } = {}) {
  const app = Fastify({ logger: opts.logger ?? false });
  app.get("/health", async () => ({ ok: true }));
  if (opts.api) await app.register(simulatorRoutes(opts.api));
  return app;
}
