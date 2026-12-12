import type { FastifyPluginAsync } from 'fastify';
import { ModuleError, isModuleError, toErrorBody } from '../lib/errors.ts';
import { COLLECTION_POINT_SEED } from './data.ts';
import { collectionPointQuerySchema } from './schema.ts';
import {
  filterCollectionPoints,
  listCollectionPoints,
  type CollectionPointDto,
} from './service.ts';

export type CollectionPointsPluginOptions = {
  /** Injected by the server once collection points live in Postgres. */
  getPoints?: () => Promise<CollectionPointDto[]>;
};

export const collectionPointsPlugin: FastifyPluginAsync<
  CollectionPointsPluginOptions
> = async (app, options) => {
  const getPoints =
    options.getPoints ?? (async () => listCollectionPoints(COLLECTION_POINT_SEED));

  app.get('/v1/collection-points', async (request, reply) => {
    const query = collectionPointQuerySchema.safeParse(request.query ?? {});
    if (!query.success) {
      return reply
        .status(400)
        .send(
          toErrorBody(
            new ModuleError(
              'invalid_filters',
              400,
              'Invalid collection point filters.',
            ),
          ),
        );
    }

    try {
      const points = await getPoints();
      return reply.send({
        items: filterCollectionPoints(points, query.data),
      });
    } catch (error) {
      if (isModuleError(error)) {
        return reply.status(error.statusCode).send(toErrorBody(error));
      }
      app.log.error({ err: error }, 'collection points lookup failed');
      return reply
        .status(503)
        .send(
          toErrorBody(
            new ModuleError(
              'module_unavailable',
              503,
              'Collection points are temporarily unavailable.',
            ),
          ),
        );
    }
  });

  app.get('/v1/collection-points/:id', async (request, reply) => {
    const id = (request.params as { id?: unknown }).id;
    if (typeof id !== 'string' || id === '') {
      return reply
        .status(400)
        .send(
          toErrorBody(
            new ModuleError(
              'invalid_filters',
              400,
              'A collection point id is required.',
            ),
          ),
        );
    }

    try {
      const points = await getPoints();
      const point = points.find(
        (candidate) => candidate.id === id || candidate.slug === id,
      );
      if (point === undefined) {
        throw new ModuleError(
          'collection_point_not_found',
          404,
          `No collection point with id "${id}".`,
        );
      }
      return reply.send(point);
    } catch (error) {
      if (isModuleError(error)) {
        return reply.status(error.statusCode).send(toErrorBody(error));
      }
      app.log.error({ err: error }, 'collection point lookup failed');
      return reply
        .status(503)
        .send(
          toErrorBody(
            new ModuleError(
              'module_unavailable',
              503,
              'Collection points are temporarily unavailable.',
            ),
          ),
        );
    }
  });
};
