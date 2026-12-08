-- Written exam section: papers, questions, submissions and the uploaded PDF sheet.

CREATE TABLE "written_files" (
	"submission_id" text PRIMARY KEY NOT NULL,
	"mime_type" text DEFAULT 'application/pdf' NOT NULL,
	"size_bytes" integer DEFAULT 0 NOT NULL,
	"data" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "written_papers" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"subject" text NOT NULL,
	"paper" text,
	"instructions" text,
	"duration_min" integer,
	"published" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "written_questions" (
	"id" text PRIMARY KEY NOT NULL,
	"paper_id" text NOT NULL,
	"position" integer DEFAULT 1 NOT NULL,
	"prompt" text NOT NULL,
	"marks" integer DEFAULT 10 NOT NULL,
	"guidance" text
);
--> statement-breakpoint
CREATE TABLE "written_submissions" (
	"id" text PRIMARY KEY NOT NULL,
	"paper_id" text NOT NULL,
	"user_id" text NOT NULL,
	"status" text DEFAULT 'uploaded' NOT NULL,
	"file_name" text,
	"file_size" integer DEFAULT 0 NOT NULL,
	"note" text,
	"marks_awarded" integer,
	"max_marks" integer,
	"feedback" text,
	"reviewed_at" timestamp with time zone,
	"reviewed_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "written_files" ADD CONSTRAINT "written_files_submission_id_written_submissions_id_fk" FOREIGN KEY ("submission_id") REFERENCES "public"."written_submissions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "written_questions" ADD CONSTRAINT "written_questions_paper_id_written_papers_id_fk" FOREIGN KEY ("paper_id") REFERENCES "public"."written_papers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "written_submissions" ADD CONSTRAINT "written_submissions_paper_id_written_papers_id_fk" FOREIGN KEY ("paper_id") REFERENCES "public"."written_papers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "written_submissions" ADD CONSTRAINT "written_submissions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "written_submissions" ADD CONSTRAINT "written_submissions_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "written_papers_subject_idx" ON "written_papers" USING btree ("subject");--> statement-breakpoint
CREATE INDEX "written_questions_paper_idx" ON "written_questions" USING btree ("paper_id","position");--> statement-breakpoint
CREATE INDEX "written_submissions_user_idx" ON "written_submissions" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "written_submissions_paper_idx" ON "written_submissions" USING btree ("paper_id");