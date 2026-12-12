import type { FastifyPluginAsync } from 'fastify';
import { CROP_SEED } from './data.ts';
import { cropListResponseSchema, cropParamsSchema } from './schema.ts';
import { listCrops, type CropDto } from './service.ts';
import { ModuleError, isModuleError, toErrorBody } from '../lib/errors.ts';

export type CropsPluginOptions = {
  /**
   * Server-owned data source. Defaults to the static seed so the plugin runs
   * before Hassan's crop table exists; swap for a Prisma-backed loader later.
   */
  getCrops?: () => Promise<CropDto[]>;
};

export const cropsPlugin: FastifyPluginAsync<CropsPluginOptions> = async (
  app,
  options,
) => {
  const getCrops = options.getCrops ?? (async () => listCrops(CROP_SEED));

  app.get('/v1/crops', async (_request, reply) => {
    try {
      const parsed = cropListResponseSchema.safeParse({
        crops: await getCrops(),
      });
      if (!parsed.success) {
        return reply
          .status(500)
          .send(
            toErrorBody(
              new ModuleError(
                'module_unavailable',
                500,
                'Crop catalogue is temporarily unavailable.',
              ),
            ),
          );
      }
      return reply.send(parsed.data);
    } catch (error) {
      if (isModuleError(error)) {
        return reply.status(error.statusCode).send(toErrorBody(error));
      }
      app.log.error({ err: error }, 'crops module request failed');
      return reply
        .status(503)
        .send(
          toErrorBody(
            new ModuleError(
              'module_unavailable',
              503,
              'Crop catalogue is temporarily unavailable.',
            ),
          ),
        );
    }
  });

  app.get('/v1/crops/:slug', async (request, reply) => {
    const params = cropParamsSchema.safeParse(request.params);
    if (!params.success) {
      return reply
        .status(400)
        .send(
          toErrorBody(
            new ModuleError('invalid_filters', 400, 'A crop slug is required.'),
          ),
        );
    }

    try {
      const crops = await getCrops();
      const crop = crops.find(
        (candidate) =>
          candidate.id === params.data.slug ||
          candidate.slug === params.data.slug,
      );
      if (crop === undefined) {
        throw new ModuleError(
          'crop_not_found',
          404,
          `No crop with id "${params.data.slug}".`,
        );
      }
      return reply.send(crop);
    } catch (error) {
      if (isModuleError(error)) {
        return reply.status(error.statusCode).send(toErrorBody(error));
      }
      app.log.error({ err: error }, 'crops module request failed');
      return reply
        .status(503)
        .send(
          toErrorBody(
            new ModuleError(
              'module_unavailable',
              503,
              'Crop catalogue is temporarily unavailable.',
            ),
          ),
        );
    }
  });
};
