import { z } from "zod";
import { accountSchema, thisDeviceSchema } from "../../accounts/account-types";
import { defineRoute } from "../define-route";

// step one of logging in: send a code to this email.
// an email the hod hasn't added, or a deactivated account, gets "failed"
// and no email is sent.
export const requestLoginCode = defineRoute({
  path: "/login/request-code",
  access: "public",
  input: z.object({ email: z.string().max(254) }),
  output: z.object({ sent: z.literal(true) }),
  failures: ["failed", "too-many-requests"],
});

// details about this device, sent when logging in so the hod can recognise
// it in the approval list
export const deviceDetailsSchema = z.object({
  publicKey: z.string().min(1).max(100),
  name: z.string().min(1).max(100),
  platform: z.string().min(1).max(50),
});

// step two: check the code. on success the app gets a session token, and
// the device is either already approved or now waiting for the hod.
export const verifyLoginCode = defineRoute({
  path: "/login/verify-code",
  access: "public",
  input: z.object({
    email: z.string().max(254),
    code: z.string().regex(/^\d{6}$/),
    device: deviceDetailsSchema,
  }),
  output: z.object({
    sessionToken: z.string(),
    account: accountSchema,
    device: thisDeviceSchema,
  }),
  failures: ["failed", "wrong-code", "code-expired", "too-many-attempts", "device-rejected"],
});

// ends the session on the server
export const logOut = defineRoute({
  path: "/login/log-out",
  access: "logged-in-any-device",
  input: z.object({}),
  output: z.object({ loggedOut: z.literal(true) }),
  failures: [],
});
