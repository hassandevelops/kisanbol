import { CreateFarmerRequest, CreateListingRequest, PkMobile, CALL_CHANNELS } from "@kisanbol/shared";
import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { requireServiceToken } from "./auth";
import type { Db } from "./db";
import { sendError } from "./errors";
import { createFarmer, getFarmerContext, type CnicKeys } from "./farmers";
import { createListing } from "./listings";

const StartCall = z.object({
  callerPhone: PkMobile,
  channel: z.enum(CALL_CHANNELS),
  direction: z.enum(["inbound", "outbound"]),
});

const invalid = (issues: z.ZodError) => ({ error: { code: "invalid_request", message: z.prettifyError(issues) } });

/** /internal/agent/* — the voice agent's tools. Service token required. */
export function agentRoutes(deps: { db: Db; serviceToken: string; cnicKeys: CnicKeys }) {
  return async (app: FastifyInstance) => {
    app.addHook("onRequest", requireServiceToken(deps.serviceToken));

    app.post("/calls", async (req, reply) => {
      const body = StartCall.safeParse(req.body);
      if (!body.success) return reply.status(400).send(invalid(body.error));
      const farmer = await deps.db.farmer.findUnique({ where: { phone: body.data.callerPhone }, select: { id: true } });
      const call = await deps.db.call.create({ data: { ...body.data, farmerId: farmer?.id } });
      return reply.status(201).send({ id: call.id, farmerId: call.farmerId });
    });

    app.get<{ Params: { phone: string } }>("/farmers/by-phone/:phone", async (req, reply) => {
      const phone = PkMobile.safeParse(req.params.phone);
      if (!phone.success) return reply.status(400).send(invalid(phone.error));
      const context = await getFarmerContext(deps.db, phone.data);
      return context ?? reply.status(404).send({ error: { code: "unknown_farmer", message: "No farmer with this phone." } });
    });

    app.post("/farmers", async (req, reply) => {
      const body = CreateFarmerRequest.safeParse(req.body);
      if (!body.success) return reply.status(400).send(invalid(body.error));
      try {
        return reply.status(201).send(await createFarmer(deps.db, deps.cnicKeys, body.data));
      } catch (err) {
        return sendError(reply, err);
      }
    });

    app.post("/listings", async (req, reply) => {
      const body = CreateListingRequest.safeParse(req.body);
      if (!body.success) return reply.status(400).send(invalid(body.error));
      try {
        return reply.status(201).send(await createListing(deps.db, body.data));
      } catch (err) {
        return sendError(reply, err);
      }
    });
  };
}
