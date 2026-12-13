import { createDataLocker, prepareCrypto } from "@sentportal/crypto";
import { createGroqLayoutFinder } from "../ai/create-groq-layout-finder";
import { connectDatabase } from "../database/connect-database";
import { createEmailSender } from "../email/send-email";
import { readSettings } from "../settings/read-settings";
import type { ApiTools } from "./api-tools";

// the server key has no versions yet; rotating it would add version 1
const serverKeyVersion = 0;

// gets everything ready that routes and scripts need: crypto, settings,
// database, the server's data locker and email
export async function createApiTools(): Promise<ApiTools> {
  await prepareCrypto();
  const settings = readSettings(process.env);
  return {
    settings,
    database: connectDatabase(settings.databaseUrl),
    serverLocker: createDataLocker([{ version: serverKeyVersion, key: settings.serverKey }]),
    sendEmail: createEmailSender(settings.resendApiKey, settings.emailFrom),
    findLayoutWithAi: createGroqLayoutFinder(settings.groqApiKey, settings.groqModel),
  };
}
