import type { FastifyInstance } from 'fastify';
import { cataloguePlugin } from './catalogue/index.ts';
import { prismaCatalogueRepository, type CatalogueDb } from './catalogue/prisma-repository.ts';
import { createCatalogueService } from './catalogue/service.ts';
import { cropsPlugin } from './crops/index.ts';
import { mandiPlugin } from './mandi/index.ts';
import { MandiService, createPrismaMandiRepository, type PrismaMandiLike } from './mandi/service.ts';

// Owned by Anjum. Each module is a Fastify plugin; the server passes in what it needs.
// Modules may read core tables; they never change orders or money directly.
export type ModuleDeps = { db?: unknown };
export type Module = { name: string; plugin: (app: FastifyInstance, deps: ModuleDeps) => Promise<void> };

export const modules: Module[] = [
  { name: 'crops', plugin: async (app) => app.register(cropsPlugin) },
  {
    name: 'mandi',
    plugin: async (app, { db }) =>
      app.register(mandiPlugin, db ? { service: new MandiService(createPrismaMandiRepository(db as PrismaMandiLike)) } : {}),
  },
  {
    name: 'catalogue',
    plugin: async (app, { db }) =>
      app.register(cataloguePlugin, db ? { service: createCatalogueService(prismaCatalogueRepository(db as CatalogueDb)) } : {}),
  },
];
