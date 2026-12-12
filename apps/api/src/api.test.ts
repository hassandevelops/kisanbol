import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { loadConfig } from "./config";
import { decryptCnic, encryptCnic, hashCnic } from "./core/crypto/cnic";
import { buildServer } from "./server";

describe("server", () => {
  it("serves core health", async () => {
    const app = await buildServer({ modules: [] });
    const res = await app.inject("/health");
    expect(res.json()).toEqual({ ok: true });
  });

  it("keeps core and healthy modules up when one module fails to register", async () => {
    const app = await buildServer({
      modules: [
        { name: "broken", plugin: async () => { throw new Error("boom"); } },
        { name: "ok", plugin: async (s) => { s.get("/ok", async () => ({ ok: true })); } },
      ],
    });
    expect((await app.inject("/health")).statusCode).toBe(200);
    expect((await app.inject("/ok")).statusCode).toBe(200);
  });
});

describe("cnic crypto", () => {
  const key = randomBytes(32);
  it("round-trips and never stores plain digits", () => {
    const blob = encryptCnic("3630212345671", key);
    expect(blob.toString("utf8")).not.toContain("3630212345671");
    expect(decryptCnic(blob, key)).toBe("3630212345671");
  });
  it("rejects tampered ciphertext", () => {
    const blob = encryptCnic("3630212345671", key);
    blob[blob.length - 1]! ^= 1;
    expect(() => decryptCnic(blob, key)).toThrow();
  });
  it("hashes deterministically per key", () => {
    expect(hashCnic("3630212345671", key)).toBe(hashCnic("3630212345671", key));
    expect(hashCnic("3630212345671", key)).not.toBe(hashCnic("3630212345671", randomBytes(32)));
  });
});

describe("config", () => {
  it("lists invalid variables", () => {
    expect(() => loadConfig({ CNIC_ENC_KEY: "short" })).toThrow(/DATABASE_URL/);
  });
});
