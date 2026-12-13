import type { z } from "zod";
import type { CommonFailure } from "./api-failures";

// every api route is described once, here in shared code: its path, who can
// call it, what it takes, what it gives back, and how it can fail. the api
// checks requests against it and the app checks responses against it, so
// the two can never quietly disagree.
//
// all routes are POST with a json body. that keeps the client simple: one
// way to call everything.

export type RouteAccess =
  // anyone, even before logging in
  | "public"
  // logged in, but the device may still be waiting for approval
  | "logged-in-any-device"
  // logged in on an approved device
  | "approved-device"
  // the hod, on an approved device
  | "hod-only";

export type RouteDefinition<
  Input extends z.ZodType = z.ZodType,
  Output extends z.ZodType = z.ZodType,
  Failure extends string = string,
  Access extends RouteAccess = RouteAccess,
> = {
  readonly path: `/${string}`;
  readonly access: Access;
  readonly input: Input;
  readonly output: Output;
  readonly failures: readonly Failure[];
};

// describes one route. the generic types are inferred from the arguments,
// so each route keeps its exact access level and failure reasons as types.
export function defineRoute<
  Input extends z.ZodType,
  Output extends z.ZodType,
  Access extends RouteAccess,
  Failure extends string = never,
>(definition: RouteDefinition<Input, Output, Failure, Access>): RouteDefinition<Input, Output, Failure, Access> {
  return definition;
}

// helpers to pull a route's types back out
export type RouteInput<Route extends RouteDefinition> = z.infer<Route["input"]>;
export type RouteOutput<Route extends RouteDefinition> = z.infer<Route["output"]>;
// the reasons only this route can fail with
export type RouteOwnFailure<Route extends RouteDefinition> = Route["failures"][number];
// every reason a call to this route can fail with, as the app sees it
export type RouteFailure<Route extends RouteDefinition> = RouteOwnFailure<Route> | CommonFailure;
