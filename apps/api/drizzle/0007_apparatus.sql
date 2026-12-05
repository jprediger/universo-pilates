ALTER TABLE "exercises" ADD COLUMN "apparatus" text DEFAULT 'mat' NOT NULL;--> statement-breakpoint
UPDATE "exercises" SET "apparatus" = 'reformer' WHERE "name" IN ('Footwork no Reformer', 'Elephant', 'Long Stretch', 'Stomach Massage', 'Frog', 'Short Box – Round Back', 'Short Box – Twist');--> statement-breakpoint
UPDATE "exercises" SET "apparatus" = 'cadillac' WHERE "name" = 'Cat Stretch (Cadillac)';--> statement-breakpoint
ALTER TABLE "exercises" ALTER COLUMN "apparatus" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "workouts" ADD COLUMN "apparatus" text[] DEFAULT '{}' NOT NULL;
