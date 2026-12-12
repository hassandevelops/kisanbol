import { httpAgentApi } from "./api-client";
import { loadConfig } from "./config";
import { buildServer } from "./server";

const config = loadConfig();
const app = await buildServer({ logger: true, api: httpAgentApi(config.API_URL, config.SERVICE_TOKEN) });
await app.listen({ port: config.PORT, host: "0.0.0.0" });
