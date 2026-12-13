import { fail, type Result, type RouteDefinition, type RouteInput } from "@sentportal/shared";
import type { Context, Hono } from "hono";
import { checkRouteAccess } from "../access/check-route-access";
import { checkKeyState } from "./check-key-state";
import { findSession, readBearerToken } from "../access/find-session";
import type { ApiTools } from "./api-tools";
import type { HandlerContext, RouteHandler } from "./route-handler";
import { statusForFailure } from "./status-for-failure";

// sends a result back as json: { ok: true, value } or { ok: false, reason }
function reply(context: Context, result: Result<unknown, string>) {
  return context.json(result, result.ok ? 200 : statusForFailure(result.reason));
}

// reads the json body. an empty or broken body becomes undefined and then
// fails the input check below with "invalid-request".
async function readJsonBody(context: Context): Promise<unknown> {
  try {
    return await context.req.json();
  } catch {
    return undefined;
  }
}

// wires one route from the shared contract to its handler.
// every request goes through the same steps, in this order:
//   1. check the body against the route's input schema
//   2. check the session and access level (except public routes), and
//      that the department key isn't being changed
//   3. run the handler
//   4. catch anything unexpected, log it, and answer "server-error"
export function registerRoute<Route extends RouteDefinition>(
  app: Hono,
  route: Route,
  handler: RouteHandler<Route>,
  tools: ApiTools,
): void {
  app.post(route.path, async (context) => {
    const input = route.input.safeParse(await readJsonBody(context));
    if (!input.success) {
      return reply(context, fail("invalid-request"));
    }

    try {
      let handlerContext: { tools: ApiTools; session?: unknown } = { tools };

      if (route.access !== "public") {
        const session = await findSession(tools, readBearerToken(context.req.header("authorization")));
        if (!session.ok) {
          return reply(context, session);
        }
        const allowed = checkRouteAccess(route.access, session.value);
        if (!allowed.ok) {
          return reply(context, allowed);
        }
        const keyState = await checkKeyState(tools, route.path, context.req.header("x-key-version"));
        if (!keyState.ok) {
          return reply(context, keyState);
        }
        handlerContext = { tools, session: allowed.value };
      }

      // the checks above are exactly what these two types describe: the input
      // was parsed by this route's own schema, and public routes get only
      // tools while every other route gets a checked session. typescript
      // can't follow that through the generic, so we state it here, once.
      const result = await handler(input.data as RouteInput<Route>, handlerContext as HandlerContext<Route>);
      return reply(context, result);
    } catch (error) {
      console.error(`${route.path} failed:`, error);
      return reply(context, fail("server-error"));
    }
  });
}
