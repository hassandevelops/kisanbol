import { loadConfig } from "./config";
import { buildServer } from "./server";

const config = loadConfig();
const app = await buildServer({ logger: true });
await app.listen({ port: config.PORT, host: "0.0.0.0" });
