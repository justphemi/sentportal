import { apiRoutes, type RouteName } from "@sentportal/shared";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { secureHeaders } from "hono/secure-headers";
import type { ApiTools } from "./api-tools";
import { registerRoute } from "./register-route";
import { routeHandlers } from "./route-handlers";
import { registerVerifyPage } from "./verify-page";

// registers one named route. being generic over the name keeps each route
// matched with its own handler's types.
function registerNamedRoute<Name extends RouteName>(app: Hono, name: Name, tools: ApiTools): void {
  registerRoute(app, apiRoutes[name], routeHandlers[name], tools);
}

// builds the api: security headers, a size limit on requests, a health
// check, and every route from the shared contract
export function createApp(tools: ApiTools): Hono {
  const app = new Hono();

  app.use(secureHeaders());
  // nothing the app sends should come close to this; it stops huge bodies early
  app.use(bodyLimit({ maxSize: 2 * 1024 * 1024 }));

  // lets the app (and us) check the api is up. also wakes neon from sleep.
  app.get("/health", (context) => context.json({ ok: true }));

  // the public page a signed transcript's qr code opens
  registerVerifyPage(app, tools);

  for (const name of Object.keys(apiRoutes) as RouteName[]) {
    registerNamedRoute(app, name, tools);
  }

  app.notFound((context) => context.json({ ok: false, reason: "invalid-request" }, 404));
  return app;
}
