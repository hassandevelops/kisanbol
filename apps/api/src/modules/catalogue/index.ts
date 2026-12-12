import type { FastifyPluginAsync, FastifyReply } from 'fastify';
import { ModuleError, isModuleError, toErrorBody } from '../lib/errors.ts';
import { normaliseListingFilters } from './query.ts';
import { farmerParamsSchema } from './schema.ts';
import type { CatalogueService } from './service.ts';

export type CataloguePluginOptions = {
  /**
   * Built by the server with `createCatalogueService(prismaCatalogueRepository(db))`.
   * Optional so the module is registerable before the DB layer lands; callers
   * already degrade when the catalogue is unavailable.
   */
  service?: CatalogueService;
};

function unavailable(reply: FastifyReply) {
  return reply
    .status(503)
    .send(
      toErrorBody(
        new ModuleError(
          'catalogue_unavailable',
          503,
          'Catalogue is temporarily unavailable.',
        ),
      ),
    );
}

export const cataloguePlugin: FastifyPluginAsync<
  CataloguePluginOptions
> = async (app, options) => {
  app.get('/v1/listings', async (request, reply) => {
    if (options.service === undefined) return unavailable(reply);

    try {
      const filters = normaliseListingFilters(
        (request.query ?? {}) as Record<string, unknown>,
      );
      const page = await options.service.browse(filters);
      return reply.send(page);
    } catch (error) {
      if (isModuleError(error)) {
        return reply.status(error.statusCode).send(toErrorBody(error));
      }
      app.log.error({ err: error }, 'catalogue browse failed');
      return unavailable(reply);
    }
  });

  app.get('/v1/farmers/:farmerId/shop', async (request, reply) => {
    if (options.service === undefined) return unavailable(reply);

    const params = farmerParamsSchema.safeParse(request.params);
    if (!params.success) {
      return reply
        .status(400)
        .send(
          toErrorBody(
            new ModuleError('invalid_filters', 400, 'A farmer id is required.'),
          ),
        );
    }

    try {
      const shop = await options.service.farmerShop(params.data.farmerId);
      return reply.send(shop);
    } catch (error) {
      if (isModuleError(error)) {
        return reply.status(error.statusCode).send(toErrorBody(error));
      }
      app.log.error({ err: error }, 'farmer shop lookup failed');
      return unavailable(reply);
    }
  });
};
