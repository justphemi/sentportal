import { serve } from "@hono/node-server";
import { createApiTools } from "./create-api-tools";
import { createApp } from "./create-app";

// starts the api on this machine (development, or any plain node host)
async function startServer(): Promise<void> {
  const tools = await createApiTools();
  const app = createApp(tools);

  serve({ fetch: app.fetch, port: tools.settings.port }, (info) => {
    console.log(`sentportal api listening on http://localhost:${info.port}`);
    if (!tools.settings.resendApiKey) {
      console.log("no RESEND_API_KEY set: login codes will be printed here instead of emailed");
    }
  });
}

startServer().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
