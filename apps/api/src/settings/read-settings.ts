import { readServerKey, type ServerKey } from "@sentportal/crypto";
import { z } from "zod";

// everything the api needs from its environment, checked once at startup.
// if anything is missing or wrong the api refuses to start and says why,
// instead of failing later in the middle of someone's login.

export type ApiSettings = {
  readonly databaseUrl: string;
  readonly serverKey: ServerKey;
  // null means "print login codes in the terminal" (development only)
  readonly resendApiKey: string | null;
  readonly emailFrom: string;
  readonly allowedEmailDomain: string;
  // null turns the ai off; result sheet layouts are then set by hand
  readonly groqApiKey: string | null;
  readonly groqModel: string;
  readonly port: number;
  // where the api can be reached from outside, for verify links in emails
  readonly publicAddress: string;
};

const environmentShape = z.object({
  DATABASE_URL: z.string().min(1, "DATABASE_URL is missing"),
  SERVER_KEY: z.string().min(1, "SERVER_KEY is missing"),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("SENTPORTAL <no-reply@example.com>"),
  ALLOWED_EMAIL_DOMAIN: z.string().default(""),
  GROQ_API_KEY: z.string().optional(),
  GROQ_MODEL: z.string().default("openai/gpt-oss-120b"),
  PORT: z.coerce.number().int().positive().default(8787),
  PUBLIC_URL: z.url().optional(),
});

// reads and checks the settings. throws with a clear message if they're wrong,
// because there is nothing sensible the api can do without them.
export function readSettings(environment: NodeJS.ProcessEnv): ApiSettings {
  const parsed = environmentShape.safeParse(environment);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => `- ${issue.message}`).join("\n");
    throw new Error(`the api settings aren't right:\n${problems}\nsee .env.example`);
  }

  const serverKey = readServerKey(parsed.data.SERVER_KEY);
  if (!serverKey) {
    throw new Error("SERVER_KEY must be 32 random bytes in base64. see .env.example for how to make one.");
  }

  const resendApiKey = parsed.data.RESEND_API_KEY?.trim() || null;

  return {
    databaseUrl: parsed.data.DATABASE_URL,
    serverKey,
    resendApiKey,
    emailFrom: parsed.data.EMAIL_FROM,
    allowedEmailDomain: parsed.data.ALLOWED_EMAIL_DOMAIN,
    groqApiKey: parsed.data.GROQ_API_KEY?.trim() || null,
    groqModel: parsed.data.GROQ_MODEL,
    port: parsed.data.PORT,
    publicAddress: (parsed.data.PUBLIC_URL ?? `http://localhost:${parsed.data.PORT}`).replace(/\/+$/, ""),
  };
}
