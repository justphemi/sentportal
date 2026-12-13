CREATE TABLE "cohort_advisors" (
	"cohort_id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"assigned_at" timestamp with time zone DEFAULT now() NOT NULL,
	"assigned_by" text NOT NULL,
	CONSTRAINT "cohort_advisors_account_id_unique" UNIQUE("account_id")
);
--> statement-breakpoint
CREATE TABLE "cohorts" (
	"id" text PRIMARY KEY NOT NULL,
	"entry_session_lookup" text NOT NULL,
	"encrypted_entry_session" text NOT NULL,
	"added_at" timestamp with time zone DEFAULT now() NOT NULL,
	"added_by" text NOT NULL,
	CONSTRAINT "cohorts_entry_session_lookup_unique" UNIQUE("entry_session_lookup")
);
--> statement-breakpoint
ALTER TABLE "department" ADD COLUMN "encrypted_current_session" text;--> statement-breakpoint
ALTER TABLE "department" ADD COLUMN "session_version" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "cohort_advisors" ADD CONSTRAINT "cohort_advisors_cohort_id_cohorts_id_fk" FOREIGN KEY ("cohort_id") REFERENCES "public"."cohorts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cohort_advisors" ADD CONSTRAINT "cohort_advisors_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cohort_advisors" ADD CONSTRAINT "cohort_advisors_assigned_by_accounts_id_fk" FOREIGN KEY ("assigned_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cohorts" ADD CONSTRAINT "cohorts_added_by_accounts_id_fk" FOREIGN KEY ("added_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;