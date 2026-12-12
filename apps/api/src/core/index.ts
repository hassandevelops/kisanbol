import type { FastifyInstance } from "fastify";

/** Core routes: everything onboard → list → order → pay needs. Never imports from ../modules. */
export async function core(app: FastifyInstance) {
  app.get("/health", async () => ({ ok: true }));
}
