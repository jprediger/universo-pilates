ALTER TABLE "instructors" ALTER COLUMN "name" SET DEFAULT '';--> statement-breakpoint
ALTER TABLE "instructors" ALTER COLUMN "password_hash" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "instructors" ADD COLUMN "is_admin" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "instructors" ADD COLUMN "link_token_hash" text;--> statement-breakpoint
ALTER TABLE "instructors" ADD COLUMN "link_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "instructors" ADD CONSTRAINT "instructors_linkTokenHash_unique" UNIQUE("link_token_hash");--> statement-breakpoint
-- Existing studios: the first instructor becomes admin, so every studio can manage its team.
UPDATE "instructors" SET "is_admin" = true WHERE "id" IN (SELECT DISTINCT ON ("studio_id") "id" FROM "instructors" ORDER BY "studio_id", "created_at");
