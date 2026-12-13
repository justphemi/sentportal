import { randomBytes, randomUUID } from "node:crypto";
import { createDataLocker, prepareCrypto, readServerKey } from "@sentportal/crypto";
import {
  apiRoutes,
  cleanEmailAddress,
  readApiReply,
  type ApiRoutes,
  type Result,
  type Role,
  type RouteFailure,
  type RouteName,
  type RouteOutput,
} from "@sentportal/shared";
import { sql } from "drizzle-orm";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type { Hono } from "hono";
import { emailLookupFor, encryptAccountDetails } from "../access/account-details";
import { connectDatabase } from "../database/connect-database";
import { accountsTable } from "../database/tables/accounts-table";
import type { EmailMessage } from "../email/send-email";
import type { LayoutFinder } from "../ai/layout-finder";
import type { ApiTools } from "../server/api-tools";
import { createApp } from "../server/create-app";

// builds a real api against a separate test database, with emails caught
// in a list instead of sent, so tests can read the login codes

export type TestApi = {
  readonly app: Hono;
  readonly tools: ApiTools;
  readonly sentEmails: EmailMessage[];
  // what was sent to the stand-in ai, and what it answers next
  readonly askedAi: string[];
  setAiAnswer(answer: Awaited<ReturnType<LayoutFinder>>): void;
  addAccount(role: Role, email: string, name: string): Promise<string>;
  // calls a route like the app would, and checks the reply against the contract
  call<Name extends RouteName>(
    name: Name,
    input: unknown,
    sessionToken?: string,
  ): Promise<Result<RouteOutput<ApiRoutes[Name]>, RouteFailure<ApiRoutes[Name]>>>;
  lastCodeSentTo(email: string): string;
  // asks for a code and logs in with it, as the app would
  logIn(email: string, devicePublicKey: string, deviceName?: string): Promise<RouteOutput<ApiRoutes["verifyLoginCode"]>>;
  close(): Promise<void>;
};

export async function createTestApi(): Promise<TestApi> {
  const databaseUrl = process.env.TEST_DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("TEST_DATABASE_URL is missing");
  }
  await prepareCrypto();

  const serverKey = readServerKey(randomBytes(32).toString("base64"));
  if (!serverKey) throw new Error("could not make a server key");

  const database = connectDatabase(databaseUrl);
  await migrate(database, { migrationsFolder: "./migrations" });
  // start every test file from empty tables
  await database.execute(
    sql`truncate table transcript_returns, transcripts, activity_log, audit_log, sheet_layouts, courses, semester_results, students, cohort_advisors, cohorts, sessions, login_codes, department, devices, accounts restart identity cascade`,
  );

  const sentEmails: EmailMessage[] = [];
  const askedAi: string[] = [];
  let aiAnswer: Awaited<ReturnType<LayoutFinder>> = { ok: false, reason: "ai-not-set-up" };
  const tools: ApiTools = {
    database,
    settings: {
      databaseUrl,
      serverKey,
      resendApiKey: null,
      emailFrom: "test@example.com",
      allowedEmailDomain: "",
      groqApiKey: null,
      groqModel: "test",
      port: 0,
      publicAddress: "https://verify.example.com",
    },
    serverLocker: createDataLocker([{ version: 0, key: serverKey }]),
    sendEmail: async (message) => {
      sentEmails.push(message);
      return true;
    },
    // a stand-in for the ai: tests set what it answers
    findLayoutWithAi: async (titleRows) => {
      askedAi.push(titleRows);
      return aiAnswer;
    },
  };
  const app = createApp(tools);

  const testApi: TestApi = {
    app,
    tools,
    sentEmails,
    askedAi,
    setAiAnswer(answer) {
      aiAnswer = answer;
    },

    async addAccount(role, email, name) {
      const cleanEmail = cleanEmailAddress(email);
      if (!cleanEmail) throw new Error(`not an email: ${email}`);
      const id = randomUUID();
      await database.insert(accountsTable).values({
        id,
        emailLookup: emailLookupFor(serverKey, cleanEmail),
        ...encryptAccountDetails(tools.serverLocker, id, cleanEmail, name),
        role,
      });
      return id;
    },

    async call(name, input, sessionToken) {
      const response = await app.request(apiRoutes[name].path, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(sessionToken ? { authorization: `Bearer ${sessionToken}` } : {}),
        },
        body: JSON.stringify(input),
      });
      return readApiReply(apiRoutes[name], await response.json());
    },

    lastCodeSentTo(email) {
      const message = sentEmails.filter((sent) => sent.to === email).at(-1);
      const code = message?.text.match(/\b(\d{6})\b/)?.[1];
      if (!code) throw new Error(`no login code was sent to ${email}`);
      return code;
    },

    async logIn(email, devicePublicKey, deviceName = "Test computer") {
      const requested = await testApi.call("requestLoginCode", { email });
      if (!requested.ok) throw new Error(`no code for ${email}: ${requested.reason}`);
      const verified = await testApi.call("verifyLoginCode", {
        email,
        code: testApi.lastCodeSentTo(email),
        device: { publicKey: devicePublicKey, name: deviceName, platform: "darwin" },
      });
      if (!verified.ok) throw new Error(`login failed for ${email}: ${verified.reason}`);
      return verified.value;
    },

    async close() {
      await database.$client.end();
    },
  };
  return testApi;
}
