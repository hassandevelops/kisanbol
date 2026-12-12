import type { FastifyPluginAsync, FastifyReply } from 'fastify';
import { ModuleError, isModuleError, toErrorBody } from '../lib/errors';
import { requireActor } from '../lib/actor';
import {
  deliveryQuoteRequestSchema,
  deliveryScheduleRequestSchema,
} from './schema';
import { toDeliveryDto, type DeliveryService } from './service';

export type DeliveryPluginOptions = {
  /**
   * Built by the server from the Prisma repository, the provider registry and
   * the core order actions. Without it the routes answer 503 and callers fall
   * back to a manual booking.
   */
  service?: DeliveryService;
};

const OPS_ROLES = ['ops'] as const; // matches packages/shared ROLES
const CUSTOMER_ROLES = ['buyer', 'ops'] as const;

function unavailable(reply: FastifyReply, message: string) {
  return reply
    .status(503)
    .send(
      toErrorBody(new ModuleError('delivery_provider_unavailable', 503, message)),
    );
}

function send(reply: FastifyReply, error: unknown, message: string) {
  if (isModuleError(error)) {
    return reply.status(error.statusCode).send(toErrorBody(error));
  }
  return unavailable(reply, message);
}

export const deliveryPlugin: FastifyPluginAsync<DeliveryPluginOptions> = async (
  app,
  options = {},
) => {
  app.post('/v1/deliveries/quote', async (request, reply) => {
    try {
      requireActor(request, CUSTOMER_ROLES);
    } catch (error) {
      return send(reply, error, 'Delivery quotes are unavailable.');
    }

    const body = deliveryQuoteRequestSchema.safeParse(request.body ?? {});
    if (!body.success) {
      return reply.status(400).send(
        toErrorBody(
          new ModuleError(
            'invalid_filters',
            400,
            'Invalid delivery quote request.',
            body.error.issues.map(
              (issue) => `${issue.path.join('.')}: ${issue.message}`,
            ),
          ),
        ),
      );
    }

    if (options.service === undefined) {
      return unavailable(reply, 'Delivery quotes are unavailable.');
    }

    try {
      return reply.send(options.service.quote(body.data));
    } catch (error) {
      app.log.error({ err: error }, 'delivery quote failed');
      return send(reply, error, 'Delivery quotes are unavailable.');
    }
  });

  app.post('/internal/ops/deliveries', async (request, reply) => {
    try {
      requireActor(request, OPS_ROLES);
    } catch (error) {
      return send(reply, error, 'Delivery booking is unavailable.');
    }

    const body = deliveryScheduleRequestSchema.safeParse(request.body ?? {});
    if (!body.success) {
      return reply.status(400).send(
        toErrorBody(
          new ModuleError(
            'invalid_filters',
            400,
            'Invalid delivery booking.',
            body.error.issues.map(
              (issue) => `${issue.path.join('.')}: ${issue.message}`,
            ),
          ),
        ),
      );
    }

    if (options.service === undefined) {
      return unavailable(reply, 'Delivery booking is unavailable.');
    }

    try {
      const result = await options.service.schedule(body.data);
      // Ops needs the tracking reference; the buyer-facing read never includes
      // the courier contacts.
      return reply.status(201).send({
        delivery: toDeliveryDto(result.delivery),
        quote: result.quote,
        ...(result.fallbackReason === undefined
          ? {}
          : { fallbackReason: result.fallbackReason }),
      });
    } catch (error) {
      app.log.error({ err: error }, 'delivery booking failed');
      return send(reply, error, 'Delivery booking is unavailable.');
    }
  });

  app.get('/v1/orders/:orderId/delivery', async (request, reply) => {
    try {
      requireActor(request, CUSTOMER_ROLES);
    } catch (error) {
      return send(reply, error, 'Delivery tracking is unavailable.');
    }

    const orderId = (request.params as { orderId?: unknown }).orderId;
    if (typeof orderId !== 'string' || orderId === '') {
      return reply.status(400).send(
        toErrorBody(
          new ModuleError('invalid_filters', 400, 'An order id is required.'),
        ),
      );
    }

    if (options.service === undefined) {
      return unavailable(reply, 'Delivery tracking is unavailable.');
    }

    try {
      const record = await options.service.findByOrder(orderId);
      if (record === null) {
        return reply.status(404).send(
          toErrorBody(
            new ModuleError(
              'delivery_not_found',
              404,
              'No delivery is booked for this order.',
            ),
          ),
        );
      }
      return reply.send(toDeliveryDto(record));
    } catch (error) {
      app.log.error({ err: error }, 'delivery lookup failed');
      return send(reply, error, 'Delivery tracking is unavailable.');
    }
  });

  app.post('/internal/ops/deliveries/:orderId/cancel', async (request, reply) => {
    try {
      requireActor(request, OPS_ROLES);
    } catch (error) {
      return send(reply, error, 'Delivery cancellation is unavailable.');
    }

    const orderId = (request.params as { orderId?: unknown }).orderId;
    if (typeof orderId !== 'string' || orderId === '') {
      return reply.status(400).send(
        toErrorBody(
          new ModuleError('invalid_filters', 400, 'An order id is required.'),
        ),
      );
    }

    if (options.service === undefined) {
      return unavailable(reply, 'Delivery cancellation is unavailable.');
    }

    try {
      const record = await options.service.cancel(orderId);
      return reply.send(toDeliveryDto(record));
    } catch (error) {
      app.log.error({ err: error }, 'delivery cancellation failed');
      return send(reply, error, 'Delivery cancellation is unavailable.');
    }
  });
};
