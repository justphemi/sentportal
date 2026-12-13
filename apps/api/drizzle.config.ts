import { defineConfig } from "drizzle-kit";

// drizzle-kit reads the table files and writes sql migrations into ./migrations
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/database/tables/*.ts",
  out: "./migrations",
});
