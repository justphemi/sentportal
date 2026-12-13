import type { Result, RouteDefinition, RouteInput, RouteOutput, RouteOwnFailure } from "@sentportal/shared";
import type { ApiTools, LoggedInSession } from "./api-tools";

// what a handler receives. public routes get no session; every other route
// is only called once the session has been checked, so it always has one.
export type HandlerContext<Route extends RouteDefinition> = Route["access"] extends "public"
  ? { readonly tools: ApiTools }
  : { readonly tools: ApiTools; readonly session: LoggedInSession };

// a route handler takes the already checked input and returns either the
// route's output or one of the route's own failure reasons. the types make
// it impossible to return a reason the route didn't declare.
export type RouteHandler<Route extends RouteDefinition> = (
  input: RouteInput<Route>,
  context: HandlerContext<Route>,
) => Promise<Result<RouteOutput<Route>, RouteOwnFailure<Route>>>;
