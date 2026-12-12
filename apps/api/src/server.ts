import Fastify, { type FastifyInstance } from "fastify";
import { agentRoutes } from "./core/agent-routes";
import { requireServiceToken } from "./core/auth";
import type { Db } from "./core/db";
import type { CnicKeys } from "./core/farmers";
import { core } from "./core";
import { modules as defaultModules, type Module } from "./modules";

export type ServerDeps = { db: Db; serviceToken: string; cnicKeys: CnicKeys };

/**
 * Builds the API. Without deps only health and DB-free module routes are served (tests).
 * A module that throws while registering is logged and skipped, so it never stops core.
 */
export async function buildServer(
  opts: { deps?: ServerDeps; modules?: Module[]; logger?: boolean } = {},
): Promise<FastifyInstance> {
  const app = Fastify({ logger: opts.logger ?? false });
  // Public catalogue reads (/v1 GET) may be called from the buyer web app and ops panel on other origins.
  app.addHook("onSend", async (req, reply) => {
    if (req.method === "GET" && req.url.startsWith("/v1/")) reply.header("access-control-allow-origin", "*");
  });
  await app.register(core);
  if (opts.deps) await app.register(agentRoutes(opts.deps), { prefix: "/internal/agent" });

  for (const mod of opts.modules ?? defaultModules) {
    await app.register(async (scope) => {
      // Module routes under /internal (e.g. mandi price for the agent) need the service token too.
      if (opts.deps) {
        const guard = requireServiceToken(opts.deps.serviceToken);
        scope.addHook("onRequest", async (req, reply) => {
          if (req.url.startsWith("/internal/")) return guard(req, reply);
        });
      }
      try {
        await mod.plugin(scope, { db: opts.deps?.db });
      } catch (err) {
        app.log.error({ err, module: mod.name }, "module failed to register; skipped");
      }
    });
  }
  return app;
}
