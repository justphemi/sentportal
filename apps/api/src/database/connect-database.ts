import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { accountsTable } from "./tables/accounts-table";
import { activityLogTable } from "./tables/activity-log-table";
import { auditLogTable } from "./tables/audit-log-table";
import { cohortAdvisorsTable } from "./tables/cohort-advisors-table";
import { cohortsTable } from "./tables/cohorts-table";
import { departmentTable } from "./tables/department-table";
import { devicesTable } from "./tables/devices-table";
import { loginCodesTable } from "./tables/login-codes-table";
import { sessionsTable } from "./tables/sessions-table";
import { coursesTable } from "./tables/courses-table";
import { semesterResultsTable } from "./tables/semester-results-table";
import { transcriptsTable } from "./tables/transcripts-table";
import { transcriptReturnsTable } from "./tables/transcript-returns-table";
import { sheetLayoutsTable } from "./tables/sheet-layouts-table";
import { studentsTable } from "./tables/students-table";

const tables = {
  accountsTable,
  activityLogTable,
  auditLogTable,
  cohortAdvisorsTable,
  cohortsTable,
  departmentTable,
  devicesTable,
  loginCodesTable,
  sessionsTable,
  studentsTable,
  semesterResultsTable,
  transcriptsTable,
  transcriptReturnsTable,
  coursesTable,
  sheetLayoutsTable,
};

// connects to postgres. the same code works for the local development
// database and for neon, which speaks normal postgres.
export function connectDatabase(databaseUrl: string) {
  const pool = new Pool({
    connectionString: databaseUrl,
    // neon pauses when idle and takes a moment to wake, so allow for that
    connectionTimeoutMillis: 15_000,
    max: 5,
  });
  // neon closes idle connections when it scales down. the pool drops the
  // closed connection and opens a new one on the next request; without this
  // listener node would treat the closed connection as fatal and stop the api.
  pool.on("error", (error) => {
    console.error(`an idle database connection closed: ${error.message}`);
  });
  return drizzle(pool, { schema: tables });
}

export type Database = ReturnType<typeof connectDatabase>;

// the type of a transaction, so helpers can run inside one
export type DatabaseTransaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
