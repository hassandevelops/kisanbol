import type { FastifyPluginAsync } from 'fastify';
import { ModuleError, isModuleError, toErrorBody } from '../lib/errors.ts';
import { mandiPriceQuerySchema } from './schema.ts';
import type { MandiService } from './service.ts';

export type MandiPluginOptions = {
  /**
   * Built by the server with `new MandiService(createPrismaMandiRepository(db))`.
   * Optional so the module can be registered before the DB wiring lands; the
   * route then fails the way the voice agent already expects (404/503).
   */
  service?: MandiService;
};

/**
 * The voice agent's only mandi tool. It must fail soft: no price means the
 * farmer names his own price (CLAUDE.md rule 6), never a blocked call.
 */
export const mandiPlugin: FastifyPluginAsync<MandiPluginOptions> = async (
  app,
  options,
) => {
  app.get('/internal/agent/mandi-price', async (request, reply) => {
    const query = mandiPriceQuerySchema.safeParse(request.query);
    if (!query.success) {
      return reply
        .status(400)
        .send(
          toErrorBody(
            new ModuleError(
              'invalid_filters',
              400,
              'cropId and district are required.',
              query.error.issues.map(
                (issue) => `${issue.path.join('.')}: ${issue.message}`,
              ),
            ),
          ),
        );
    }

    if (options.service === undefined) {
      return reply
        .status(503)
        .send(
          toErrorBody(
            new ModuleError(
              'mandi_price_unavailable',
              503,
              'Mandi prices are not available.',
            ),
          ),
        );
    }

    try {
      const price = await options.service.getPriceForAgent(query.data);
      return reply.send(price);
    } catch (error) {
      if (isModuleError(error)) {
        return reply.status(error.statusCode).send(toErrorBody(error));
      }
      // Log the failure, never the request body or farmer speech.
      app.log.error({ err: error }, 'mandi price lookup failed');
      return reply
        .status(503)
        .send(
          toErrorBody(
            new ModuleError(
              'mandi_price_unavailable',
              503,
              'Mandi prices are temporarily unavailable.',
            ),
          ),
        );
    }
  });
};
