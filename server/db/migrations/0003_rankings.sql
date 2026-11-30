CREATE TABLE "rankings" (
	"id" text PRIMARY KEY NOT NULL,
	"university" text NOT NULL,
	"short_name" text,
	"category" text DEFAULT 'public' NOT NULL,
	"city" text,
	"national_rank" integer NOT NULL,
	"world_rank" integer,
	"score" integer,
	"year" integer,
	"source" text,
	"source_url" text,
	"notes" text,
	"added_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "rankings" ADD CONSTRAINT "rankings_added_by_users_id_fk" FOREIGN KEY ("added_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rankings_rank_idx" ON "rankings" USING btree ("national_rank");--> statement-breakpoint
CREATE INDEX "rankings_university_idx" ON "rankings" USING btree ("university");--> statement-breakpoint
CREATE INDEX "rankings_category_idx" ON "rankings" USING btree ("category");
