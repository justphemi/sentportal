import type { EncryptedValue } from "@sentportal/crypto";
import { index, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { accountsTable } from "./accounts-table";
import { transcriptsTable } from "./transcripts-table";

// each time the hod sends a transcript back, with a comment encrypted by
// the app with the department key
export const transcriptReturnsTable = pgTable(
  "transcript_returns",
  {
    id: text("id").primaryKey(),
    transcriptId: text("transcript_id")
      .notNull()
      .references(() => transcriptsTable.id),
    returnedAt: timestamp("returned_at", { withTimezone: true, precision: 3 }).notNull().defaultNow(),
    returnedBy: text("returned_by")
      .notNull()
      .references(() => accountsTable.id),
    encryptedComment: text("encrypted_comment").$type<EncryptedValue>().notNull(),
  },
  (table) => [index("returns_by_transcript").on(table.transcriptId, table.returnedAt)],
);
