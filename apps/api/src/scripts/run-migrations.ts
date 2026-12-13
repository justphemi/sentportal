import { migrate } from "drizzle-orm/node-postgres/migrator";
import { connectDatabase } from "../database/connect-database";

// brings the database up to date with the sql files in ./migrations.
// safe to run any number of times: finished migrations are skipped.
async function runMigrations(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is missing. see .env.example");
  }
  const database = connectDatabase(databaseUrl);
  await migrate(database, { migrationsFolder: "./migrations" });
  await database.$client.end();
  console.log("database is up to date");
}

runMigrations().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
