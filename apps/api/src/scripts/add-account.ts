import { randomUUID } from "node:crypto";
import { parseArgs } from "node:util";
import { cleanEmailAddress, roleSchema } from "@sentportal/shared";
import { emailLookupFor, encryptAccountDetails } from "../access/account-details";
import { accountsTable } from "../database/tables/accounts-table";
import { createApiTools } from "../server/create-api-tools";

// adds an account from the command line. this is how the hod's account is
// created the very first time; advisors are normally added by the hod in the app.
//
//   pnpm add-account --role hod --email hod@example.com --name "Dr. Ada Obi"
async function addAccount(): Promise<void> {
  const { values } = parseArgs({
    options: {
      role: { type: "string" },
      email: { type: "string" },
      name: { type: "string" },
    },
  });

  const role = roleSchema.safeParse(values.role);
  const email = cleanEmailAddress(values.email ?? "");
  const name = values.name?.trim() ?? "";
  if (!role.success || !email || name === "") {
    throw new Error('usage: pnpm add-account --role hod|advisor --email someone@example.com --name "Full Name"');
  }

  const tools = await createApiTools();
  const id = randomUUID();
  const added = await tools.database
    .insert(accountsTable)
    .values({
      id,
      emailLookup: emailLookupFor(tools.settings.serverKey, email),
      ...encryptAccountDetails(tools.serverLocker, id, email, name),
      role: role.data,
    })
    .onConflictDoNothing()
    .returning({ id: accountsTable.id });
  await tools.database.$client.end();

  if (added.length === 0) {
    throw new Error(role.data === "hod" ? "there is already a hod, or that email already has an account" : "that email already has an account");
  }
  console.log(`added ${role.data} ${email}`);
}

addAccount().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
