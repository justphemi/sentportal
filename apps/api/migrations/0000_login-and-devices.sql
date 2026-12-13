CREATE TABLE "accounts" (
	"id" text PRIMARY KEY NOT NULL,
	"email_lookup" text NOT NULL,
	"encrypted_email" text NOT NULL,
	"encrypted_name" text NOT NULL,
	"role" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "accounts_email_lookup_unique" UNIQUE("email_lookup")
);
--> statement-breakpoint
CREATE TABLE "activity_log" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text,
	"device_id" text,
	"happened_at" timestamp with time zone DEFAULT now() NOT NULL,
	"action" text NOT NULL,
	"encrypted_details" text,
	"details_key" text
);
--> statement-breakpoint
CREATE TABLE "department" (
	"id" integer PRIMARY KEY NOT NULL,
	"key_version" integer NOT NULL,
	"recovery_locked_key" text NOT NULL,
	"recovery_proof_hash" text NOT NULL,
	"set_up_at" timestamp with time zone DEFAULT now() NOT NULL,
	"set_up_by" text NOT NULL,
	CONSTRAINT "single_department_row" CHECK ("department"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE "devices" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"public_key" text NOT NULL,
	"encrypted_name" text NOT NULL,
	"encrypted_platform" text NOT NULL,
	"status" text NOT NULL,
	"shared_department_key" text,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"decided_at" timestamp with time zone,
	"decided_by" text,
	"last_seen_at" timestamp with time zone,
	CONSTRAINT "one_device_per_key_per_account" UNIQUE("account_id","public_key")
);
--> statement-breakpoint
CREATE TABLE "login_codes" (
	"id" text PRIMARY KEY NOT NULL,
	"email_lookup" text NOT NULL,
	"code_hash" text NOT NULL,
	"wrong_attempts" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"token_hash" text NOT NULL,
	"account_id" text NOT NULL,
	"device_id" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	CONSTRAINT "sessions_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
ALTER TABLE "activity_log" ADD CONSTRAINT "activity_log_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "department" ADD CONSTRAINT "department_set_up_by_accounts_id_fk" FOREIGN KEY ("set_up_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_decided_by_accounts_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "public"."accounts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_device_id_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "only_one_hod" ON "accounts" USING btree ("role") WHERE "accounts"."role" = 'hod';--> statement-breakpoint
CREATE INDEX "activity_by_account" ON "activity_log" USING btree ("account_id","happened_at");--> statement-breakpoint
CREATE INDEX "login_codes_by_email" ON "login_codes" USING btree ("email_lookup","created_at");