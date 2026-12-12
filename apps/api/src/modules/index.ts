import type { FastifyInstance } from "fastify";

// Owned by Anjum. Each module is a Fastify plugin in its own folder (e.g. ./catalogue/index.ts),
// added to this list. Modules may import core service functions; core never imports modules.
export type Module = { name: string; plugin: (app: FastifyInstance) => Promise<void> };

export const modules: Module[] = [];
