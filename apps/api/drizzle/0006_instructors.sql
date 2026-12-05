ALTER TABLE "students" ADD COLUMN "responsible_instructor_id" uuid;--> statement-breakpoint
ALTER TABLE "workouts" ADD COLUMN "instructor_id" uuid;--> statement-breakpoint
ALTER TABLE "students" ADD CONSTRAINT "students_responsible_instructor_id_instructors_id_fk" FOREIGN KEY ("responsible_instructor_id") REFERENCES "public"."instructors"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workouts" ADD CONSTRAINT "workouts_instructor_id_instructors_id_fk" FOREIGN KEY ("instructor_id") REFERENCES "public"."instructors"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
UPDATE "workouts" SET "instructor_id" = "created_by";
