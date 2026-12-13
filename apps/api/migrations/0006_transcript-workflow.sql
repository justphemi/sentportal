CREATE TABLE "transcript_returns" (
	"id" text PRIMARY KEY NOT NULL,
	"transcript_id" text NOT NULL,
	"returned_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"returned_by" text NOT NULL,
	"encrypted_comment" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "transcripts" DROP CONSTRAINT "transcript_status";--> statement-breakpoint
ALTER TABLE "department" ADD COLUMN "encrypted_signature" text;--> statement-breakpoint
ALTER TABLE "transcripts" ADD COLUMN "submitted_at" timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "transcripts" ADD COLUMN "submitted_by" text;--> statement-breakpoint
ALTER TABLE "transcripts" ADD COLUMN "signed_at" timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "transcripts" ADD COLUMN "signed_by" text;--> statement-breakpoint
ALTER TABLE "transcripts" ADD COLUMN "pdf_hash" text;--> statement-breakpoint
ALTER TABLE "transcripts" ADD COLUMN "encrypted_signed_pdf" text;--> statement-breakpoint
ALTER TABLE "transcripts" ADD COLUMN "sent_at" timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "transcript_returns" ADD CONSTRAINT "transcript_returns_transcript_id_transcripts_id_fk" FOREIGN KEY ("transcript_id") REFERENCES "public"."transcripts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transcript_returns" ADD CONSTRAINT "transcript_returns_returned_by_accounts_id_fk" FOREIGN KEY ("returned_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "returns_by_transcript" ON "transcript_returns" USING btree ("transcript_id","returned_at");--> statement-breakpoint
ALTER TABLE "transcripts" ADD CONSTRAINT "transcripts_submitted_by_accounts_id_fk" FOREIGN KEY ("submitted_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transcripts" ADD CONSTRAINT "transcripts_signed_by_accounts_id_fk" FOREIGN KEY ("signed_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transcripts" ADD CONSTRAINT "transcript_status" CHECK ("transcripts"."status" in ('draft', 'awaiting-signature', 'signed', 'sent'));