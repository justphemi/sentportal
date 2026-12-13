CREATE TABLE "transcripts" (
	"id" text PRIMARY KEY NOT NULL,
	"serial_number" integer GENERATED ALWAYS AS IDENTITY (sequence name "transcripts_serial_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"cohort_id" text NOT NULL,
	"student_id" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"encrypted_snapshot" text NOT NULL,
	"made_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"made_by" text NOT NULL,
	CONSTRAINT "transcripts_serial_number_unique" UNIQUE("serial_number"),
	CONSTRAINT "transcript_status" CHECK ("transcripts"."status" in ('draft'))
);
--> statement-breakpoint
ALTER TABLE "transcripts" ADD CONSTRAINT "transcripts_cohort_id_cohorts_id_fk" FOREIGN KEY ("cohort_id") REFERENCES "public"."cohorts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transcripts" ADD CONSTRAINT "transcripts_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transcripts" ADD CONSTRAINT "transcripts_made_by_accounts_id_fk" FOREIGN KEY ("made_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "transcripts_by_student" ON "transcripts" USING btree ("student_id","made_at");