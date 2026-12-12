import Fastify from "fastify";

export async function buildServer(opts: { logger?: boolean } = {}) {
  const app = Fastify({ logger: opts.logger ?? false });
  app.get("/health", async () => ({ ok: true }));
  return app;
}
