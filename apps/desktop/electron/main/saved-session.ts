import { z } from "zod";
import { readProtected, removeProtected, saveProtected } from "./protected-file";

// the session token from the last login on this computer, so people don't
// need a new code every time they open the app (the server ends it after a week)

const fileName = "session";
const savedShape = z.object({ sessionToken: z.string().min(1) });

let cachedToken: string | null | undefined;

// the current session token, or null if nobody is logged in
export async function readSessionToken(): Promise<string | null> {
  if (cachedToken === undefined) {
    cachedToken = (await readProtected(fileName, savedShape))?.sessionToken ?? null;
  }
  return cachedToken;
}

// remembers a new session after logging in
export async function saveSessionToken(sessionToken: string): Promise<void> {
  await saveProtected(fileName, { sessionToken });
  cachedToken = sessionToken;
}

// forgets the session on log out, or when the server says it has ended
export async function forgetSession(): Promise<void> {
  await removeProtected(fileName);
  cachedToken = null;
}
