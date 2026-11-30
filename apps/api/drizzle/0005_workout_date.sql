DROP INDEX "workouts_student_id_created_at_index";--> statement-breakpoint
ALTER TABLE "workouts" ADD COLUMN "date" date;--> statement-breakpoint
UPDATE "workouts" SET "date" = ("created_at" AT TIME ZONE 'America/Sao_Paulo')::date;--> statement-breakpoint
ALTER TABLE "workouts" ALTER COLUMN "date" SET NOT NULL;--> statement-breakpoint
CREATE INDEX "workouts_student_id_date_created_at_index" ON "workouts" USING btree ("student_id","date","created_at");
