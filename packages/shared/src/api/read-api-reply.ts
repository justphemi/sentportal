import { z } from "zod";
import { fail, succeed, type Result } from "../result";
import { commonFailures, type CommonFailure } from "./api-failures";
import type { RouteDefinition, RouteFailure, RouteOutput } from "./define-route";

const replyShape = z.union([
  z.object({ ok: z.literal(true), value: z.unknown() }),
  z.object({ ok: z.literal(false), reason: z.string() }),
]);

// checks a reply from the api against the route's contract before the app
// trusts it. anything unexpected (a wrong shape, a reason the route doesn't
// declare) becomes "server-error", so the app never acts on a surprise.
export function readApiReply<Route extends RouteDefinition>(
  route: Route,
  body: unknown,
): Result<RouteOutput<Route>, RouteFailure<Route>> {
  const reply = replyShape.safeParse(body);
  if (!reply.success) {
    return fail("server-error");
  }

  if (reply.data.ok) {
    const value = route.output.safeParse(reply.data.value);
    return value.success ? succeed(value.data as RouteOutput<Route>) : fail("server-error");
  }

  const reason = reply.data.reason;
  const isKnown = (commonFailures as readonly string[]).includes(reason) || route.failures.includes(reason);
  return fail(isKnown ? (reason as RouteFailure<Route>) : ("server-error" satisfies CommonFailure));
}
