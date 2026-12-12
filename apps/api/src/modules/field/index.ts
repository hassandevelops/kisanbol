import type { FastifyPluginAsync, FastifyReply } from 'fastify';
import { ModuleError, isModuleError, toErrorBody } from '../lib/errors';
import { requireActor, type Actor } from '../lib/actor';
import {
  farmerVerifySchema,
  fieldAssignmentQuerySchema,
  fieldCheckInSchema,
  photoUploadRequestSchema,
} from './schema';
import type { FieldService } from './service';

export type FieldPluginOptions = {
  /** Built by the server with the core order/farmer actions injected. */
  service?: FieldService;
};

const FIELD_ROLES = ['field_agent', 'ops'] as const; // matches packages/shared ROLES

function unavailable(reply: FastifyReply, message: string) {
  return reply
    .status(503)
    .send(toErrorBody(new ModuleError('module_unavailable', 503, message)));
}

function send(reply: FastifyReply, error: unknown, message: string) {
  if (isModuleError(error)) {
    return reply.status(error.statusCode).send(toErrorBody(error));
  }
  return unavailable(reply, message);
}

function actorOr401(
  request: unknown,
  reply: FastifyReply,
): Actor | FastifyReply {
  try {
    return requireActor(request, FIELD_ROLES);
  } catch (error) {
    return send(reply, error, 'Field actions are unavailable.');
  }
}

export const fieldPlugin: FastifyPluginAsync<FieldPluginOptions> = async (
  app,
  options = {},
) => {
  app.get('/v1/field/assignments', async (request, reply) => {
    const actor = actorOr401(request, reply);
    if ('statusCode' in actor) return actor;

    const query = fieldAssignmentQuerySchema.safeParse(request.query ?? {});
    if (!query.success) {
      return reply.status(400).send(
        toErrorBody(
          new ModuleError(
            'invalid_filters',
            400,
            'Invalid assignment filters.',
            query.error.issues.map(
              (issue) => `${issue.path.join('.')}: ${issue.message}`,
            ),
          ),
        ),
      );
    }

    if (options.service === undefined) {
      return unavailable(reply, 'Field assignments are unavailable.');
    }

    try {
      // The repository scopes field agents to their own point; the query value
      // is a filter ops use to look at another collection point.
      const items = await options.service.assignments({
        pointId: query.data.pointId,
        date: query.data.date,
      });
      return reply.send({ items });
    } catch (error) {
      app.log.error({ err: error }, 'field assignments failed');
      return send(reply, error, 'Field assignments are unavailable.');
    }
  });

  app.post('/internal/field/checks', async (request, reply) => {
    const actor = actorOr401(request, reply);
    if ('statusCode' in actor) return actor;

    const body = fieldCheckInSchema.safeParse(request.body ?? {});
    if (!body.success) {
      return reply.status(400).send(
        toErrorBody(
          new ModuleError(
            'field_check_invalid',
            400,
            'Invalid field check.',
            body.error.issues.map(
              (issue) => `${issue.path.join('.')}: ${issue.message}`,
            ),
          ),
        ),
      );
    }

    if (options.service === undefined) {
      return unavailable(reply, 'Field checks are unavailable.');
    }

    try {
      const check = await options.service.checkIn(body.data, actor.id);
      return reply.status(201).send(check);
    } catch (error) {
      app.log.error({ err: error }, 'field check failed');
      return send(reply, error, 'Field checks are unavailable.');
    }
  });

  app.post('/internal/field/checks/:checkId/photos', async (request, reply) => {
    const actor = actorOr401(request, reply);
    if ('statusCode' in actor) return actor;

    const checkId = (request.params as { checkId?: unknown }).checkId;
    if (typeof checkId !== 'string' || checkId === '') {
      return reply.status(400).send(
        toErrorBody(
          new ModuleError('invalid_filters', 400, 'A check id is required.'),
        ),
      );
    }

    const body = photoUploadRequestSchema.safeParse(request.body ?? {});
    if (!body.success) {
      return reply.status(400).send(
        toErrorBody(
          new ModuleError(
            'field_check_invalid',
            400,
            'Photos must be JPEG, PNG or WebP.',
          ),
        ),
      );
    }

    if (options.service === undefined) {
      return unavailable(reply, 'Photo uploads are unavailable.');
    }

    try {
      const upload = await options.service.photoUploadUrl({
        checkId,
        contentType: body.data.contentType,
      });
      return reply.send(upload);
    } catch (error) {
      app.log.error({ err: error }, 'photo upload URL failed');
      return send(reply, error, 'Photo uploads are unavailable.');
    }
  });

  app.post('/internal/field/farmers/:farmerId/verify', async (request, reply) => {
    const actor = actorOr401(request, reply);
    if ('statusCode' in actor) return actor;

    const farmerId = (request.params as { farmerId?: unknown }).farmerId;
    if (typeof farmerId !== 'string' || farmerId === '') {
      return reply.status(400).send(
        toErrorBody(
          new ModuleError('invalid_filters', 400, 'A farmer id is required.'),
        ),
      );
    }

    const body = farmerVerifySchema.safeParse(request.body ?? {});
    if (!body.success) {
      return reply.status(400).send(
        toErrorBody(
          new ModuleError(
            'field_check_invalid',
            400,
            'Invalid verification.',
            body.error.issues.map(
              (issue) => `${issue.path.join('.')}: ${issue.message}`,
            ),
          ),
        ),
      );
    }

    if (options.service === undefined) {
      return unavailable(reply, 'Farmer verification is unavailable.');
    }

    try {
      await options.service.verifyFarmer({ farmerId, ...body.data }, actor.id);
      return reply.status(204).send();
    } catch (error) {
      app.log.error({ err: error }, 'farmer verification failed');
      return send(reply, error, 'Farmer verification is unavailable.');
    }
  });
};
