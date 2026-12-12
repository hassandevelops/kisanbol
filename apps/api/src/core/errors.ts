import type { FastifyReply } from "fastify";

/** Expected failure with a stable code; anything else is a 500. */
export class CoreError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function sendError(reply: FastifyReply, err: unknown) {
  if (err instanceof CoreError) return reply.status(err.status).send({ error: { code: err.code, message: err.message } });
  throw err;
}
