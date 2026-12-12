import { randomUUID } from "node:crypto";
import { PkMobile } from "@kisanbol/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { AgentApi } from "./api-client";
import { Dialogue } from "./dialogue";
import { SIMULATOR_HTML } from "./simulator-page";

const MAX_SESSIONS = 200;
const SESSION_TTL_MS = 30 * 60_000;

/** Browser call simulator: the browser does STT/TTS, this runs the conversation against the API. */
export function simulatorRoutes(api: AgentApi) {
  const sessions = new Map<string, { dialogue: Dialogue; touched: number }>();
  const sweep = () => {
    const now = Date.now();
    for (const [id, s] of sessions) if (now - s.touched > SESSION_TTL_MS) sessions.delete(id);
  };

  return async (app: FastifyInstance) => {
    app.get("/simulator", async (_req, reply) => reply.type("text/html").send(SIMULATOR_HTML));

    app.post("/simulator/sessions", async (req, reply) => {
      const body = z.object({ phone: PkMobile }).safeParse(req.body);
      if (!body.success) return reply.status(400).send({ error: { code: "invalid_phone", message: "Enter a Pakistani mobile number." } });
      sweep();
      if (sessions.size >= MAX_SESSIONS) return reply.status(503).send({ error: { code: "busy", message: "Too many calls." } });
      const dialogue = new Dialogue(api, body.data.phone);
      const say = await dialogue.start();
      const id = randomUUID();
      sessions.set(id, { dialogue, touched: Date.now() });
      return { id, say };
    });

    app.post<{ Params: { id: string } }>("/simulator/sessions/:id/turns", async (req, reply) => {
      const session = sessions.get(req.params.id);
      if (!session) return reply.status(404).send({ error: { code: "no_session", message: "Call ended. Start a new one." } });
      const body = z.object({ text: z.string().min(1).max(500) }).safeParse(req.body);
      if (!body.success) return reply.status(400).send({ error: { code: "invalid_text", message: "Say something." } });
      session.touched = Date.now();
      const say = await session.dialogue.turn(body.data.text);
      if (say.done) sessions.delete(req.params.id);
      return { say };
    });
  };
}
