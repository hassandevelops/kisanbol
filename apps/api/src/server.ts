import Fastify, { type FastifyInstance } from "fastify";
import { core } from "./core";
import { modules as defaultModules, type Module } from "./modules";

/**
 * Builds the API. A module that throws while registering is logged and skipped,
 * so a broken module never stops core from booting.
 */
export async function buildServer(opts: { modules?: Module[]; logger?: boolean } = {}): Promise<FastifyInstance> {
  const app = Fastify({ logger: opts.logger ?? false });
  await app.register(core);

  for (const mod of opts.modules ?? defaultModules) {
    await app.register(async (scope) => {
      try {
        await mod.plugin(scope);
      } catch (err) {
        app.log.error({ err, module: mod.name }, "module failed to register; skipped");
      }
    });
  }
  return app;
}

