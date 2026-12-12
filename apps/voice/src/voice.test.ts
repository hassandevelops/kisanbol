import { expect, it } from "vitest";
import { buildServer } from "./server";

it("serves health", async () => {
  const app = await buildServer();
  expect((await app.inject("/health")).json()).toEqual({ ok: true });
});
