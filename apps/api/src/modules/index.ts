import type { FastifyInstance } from "fastify";
import { cropsPlugin } from "./crops/index";
import { collectionPointsPlugin } from "./collection-points/index";

// Owned by Anjum. Each module is a Fastify plugin in its own folder (e.g. ./catalogue/index.ts),
// added to this list. Modules may import core service functions; core never imports modules.
export type Module = { name: string; plugin: (app: FastifyInstance) => Promise<void> };

/**
 * Modules that work without database wiring yet. Everything else (catalogue,
 * mandi, delivery, field) needs core to inject a repository, the provider
 * registry or the core actions; it is registered in the same list once that
 * wiring exists — see `HANDOFF.md` §3–4.
 */
export const modules: Module[] = [
  { name: "crops", plugin: (app) => cropsPlugin(app, {}) },
  { name: "collection-points", plugin: (app) => collectionPointsPlugin(app, {}) },
];
