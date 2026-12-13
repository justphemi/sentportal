import { hashesMatch, hashSecret, type LookupHash } from "@sentportal/crypto";
import { fail, succeed, type Result } from "@sentportal/shared";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { loginCodesTable } from "../../database/tables/login-codes-table";
import type { ApiTools } from "../../server/api-tools";

const maxWrongAttempts = 5;

export type CodeProblem = "wrong-code" | "code-expired" | "too-many-attempts";

// checks a typed login code against the latest code sent to that account.
// a right code is used up immediately so it can't be used twice.
export async function checkLoginCode(
  tools: ApiTools,
  emailLookup: LookupHash,
  typedCode: string,
): Promise<Result<true, CodeProblem>> {
  const [latest] = await tools.database
    .select()
    .from(loginCodesTable)
    .where(and(eq(loginCodesTable.emailLookup, emailLookup), isNull(loginCodesTable.usedAt)))
    .orderBy(desc(loginCodesTable.createdAt))
    .limit(1);

  if (!latest || latest.expiresAt.getTime() < Date.now()) {
    return fail("code-expired");
  }
  if (latest.wrongAttempts >= maxWrongAttempts) {
    return fail("too-many-attempts");
  }

  const typedHash = hashSecret(tools.settings.serverKey, `${emailLookup}:${typedCode}`);
  if (!hashesMatch(typedHash, latest.codeHash)) {
    // counted in the database itself, so two quick guesses can't both slip through
    await tools.database
      .update(loginCodesTable)
      .set({ wrongAttempts: sql`${loginCodesTable.wrongAttempts} + 1` })
      .where(eq(loginCodesTable.id, latest.id));
    return fail(latest.wrongAttempts + 1 >= maxWrongAttempts ? "too-many-attempts" : "wrong-code");
  }

  // only the request that actually marks it used wins, so a code can't be
  // used twice even if two requests arrive at the same moment
  const usedUp = await tools.database
    .update(loginCodesTable)
    .set({ usedAt: new Date() })
    .where(and(eq(loginCodesTable.id, latest.id), isNull(loginCodesTable.usedAt)))
    .returning({ id: loginCodesTable.id });

  return usedUp.length === 1 ? succeed(true) : fail("code-expired");
}
