/**
 * Who is calling, and may they do this?
 *
 * Core's auth (@fastify/jwt + role guard) sets `request.user`. Modules check
 * the role again as defence in depth, but never create or parse tokens.
 */
import { ModuleError } from './errors.ts';

export type Actor = { id: string; role: string };

type RequestLike = {
  user?: { id?: unknown; sub?: unknown; role?: unknown };
};

export function readActor(request: unknown): Actor | null {
  const user = (request as RequestLike | null)?.user;
  if (user === undefined || user === null) return null;

  const id =
    typeof user.id === 'string'
      ? user.id
      : typeof user.sub === 'string'
        ? user.sub
        : null;
  const role = typeof user.role === 'string' ? user.role : null;

  return id !== null && role !== null ? { id, role } : null;
}

export function requireActor(
  request: unknown,
  roles: readonly string[],
): Actor {
  const actor = readActor(request);
  if (actor === null) {
    throw new ModuleError('unauthenticated', 401, 'Authentication required.');
  }
  if (!roles.includes(actor.role)) {
    throw new ModuleError(
      'forbidden',
      403,
      'You do not have access to this action.',
    );
  }
  return actor;
}
