import { loadConfig } from "./config";
import { createDb } from "./core/db";
import { buildServer } from "./server";

const config = loadConfig();
const app = await buildServer({
  logger: true,
  deps: {
    db: createDb(config.DATABASE_URL),
    serviceToken: config.SERVICE_TOKEN,
    cnicKeys: {
      encKey: Buffer.from(config.CNIC_ENC_KEY, "base64"),
      hashKey: Buffer.from(config.CNIC_HASH_KEY, "base64"),
    },
  },
});
await app.listen({ port: config.PORT, host: "0.0.0.0" });
