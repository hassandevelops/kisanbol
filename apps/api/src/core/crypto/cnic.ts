import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";

// CNIC at rest: AES-256-GCM ciphertext (iv | tag | data) for reading back, HMAC-SHA256 for unique lookup.
const IV_BYTES = 12;
const TAG_BYTES = 16;

export function encryptCnic(cnicDigits: string, key: Buffer): Buffer {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const data = Buffer.concat([cipher.update(cnicDigits, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]);
}

export function decryptCnic(blob: Uint8Array, key: Buffer): string {
  const buf = Buffer.from(blob);
  const decipher = createDecipheriv("aes-256-gcm", key, buf.subarray(0, IV_BYTES));
  decipher.setAuthTag(buf.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
  return Buffer.concat([decipher.update(buf.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]).toString("utf8");
}

export function hashCnic(cnicDigits: string, key: Buffer): string {
  return createHmac("sha256", key).update(cnicDigits).digest("hex");
}
