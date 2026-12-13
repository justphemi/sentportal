import type { EncryptedValue } from "@sentportal/crypto";
import type { TranscriptStatus } from "@sentportal/shared";
import { check, index, integer, pgTable, text, timestamp } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { accountsTable } from "./accounts-table";
import { cohortsTable } from "./cohorts-table";
import { studentsTable } from "./students-table";

// one row per transcript made, with where it is in the workflow. the serial number comes from the database,
// so two computers can never print the same one. the snapshot of what it
// was made from is encrypted by the app with the department key. a student
// with a transcript can't be deleted (no cascade on the student id).
export const transcriptsTable = pgTable(
  "transcripts",
  {
    id: text("id").primaryKey(),
    serialNumber: integer("serial_number").generatedAlwaysAsIdentity().notNull().unique(),
    cohortId: text("cohort_id")
      .notNull()
      .references(() => cohortsTable.id),
    studentId: text("student_id")
      .notNull()
      .references(() => studentsTable.id),
    status: text("status").$type<TranscriptStatus>().notNull().default("draft"),
    encryptedSnapshot: text("encrypted_snapshot").$type<EncryptedValue>().notNull(),
    madeAt: timestamp("made_at", { withTimezone: true, precision: 3 }).notNull().defaultNow(),
    madeBy: text("made_by")
      .notNull()
      .references(() => accountsTable.id),
    submittedAt: timestamp("submitted_at", { withTimezone: true, precision: 3 }),
    submittedBy: text("submitted_by").references(() => accountsTable.id),
    signedAt: timestamp("signed_at", { withTimezone: true, precision: 3 }),
    signedBy: text("signed_by").references(() => accountsTable.id),
    // a sha-256 of the signed pdf; the verify page shows it
    pdfHash: text("pdf_hash"),
    // the signed pdf, encrypted by the app with the department key
    encryptedSignedPdf: text("encrypted_signed_pdf").$type<EncryptedValue>(),
    sentAt: timestamp("sent_at", { withTimezone: true, precision: 3 }),
  },
  (table) => [index("transcripts_by_student").on(table.studentId, table.madeAt), check("transcript_status", sql`${table.status} in ('draft', 'awaiting-signature', 'signed', 'sent')`)],
);
