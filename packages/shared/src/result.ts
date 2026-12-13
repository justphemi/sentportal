// a result is how a function says "it worked, here is the value"
// or "it didn't, here is why" without throwing.
// the caller has to check `ok` before it can touch the value,
// so a failure can never be ignored by accident.
export type Result<Value, Reason extends string = string> =
  | { readonly ok: true; readonly value: Value }
  | { readonly ok: false; readonly reason: Reason };

// wraps a value as a success
export function succeed<Value>(value: Value): { readonly ok: true; readonly value: Value } {
  return { ok: true, value };
}

// wraps a reason as a failure
export function fail<Reason extends string>(reason: Reason): { readonly ok: false; readonly reason: Reason } {
  return { ok: false, reason };
}
