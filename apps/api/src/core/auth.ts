import { createHash, timingSafeEqual } from "node:crypto";
import type { FastifyReply, FastifyRequest } from "fastify";

const digest = (s: string) => createHash("sha256").update(s).digest();

/** Requires "Authorization: Bearer <SERVICE_TOKEN>" (the voice service). Constant-time compare. */
export function requireServiceToken(token: string) {
  const expected = digest(token);
  return async (req: FastifyRequest, reply: FastifyReply) => {
    const header = req.headers.authorization ?? "";
    const given = header.startsWith("Bearer ") ? header.slice(7) : "";
    if (!given || !timingSafeEqual(digest(given), expected)) {
      return reply.status(401).send({ error: { code: "unauthorized", message: "Service token required." } });
    }
  };
}
