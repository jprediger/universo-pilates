-- Exercises always belong to a studio: copy the former global seed (studio_id NULL) into every
-- existing studio, then drop the global rows. A mapping table keeps old → new ids so the
-- category links can be copied too. No workout references exercises yet.
CREATE TEMP TABLE "exercise_copy" AS
SELECT gen_random_uuid() AS "new_id", s."id" AS "studio_id", e."id" AS "old_id"
FROM "exercises" e CROSS JOIN "studios" s
WHERE e."studio_id" IS NULL;
--> statement-breakpoint
INSERT INTO "exercises" ("id", "studio_id", "name", "description", "photo_key", "video_key", "poster_key")
SELECT c."new_id", c."studio_id", e."name", e."description", e."photo_key", e."video_key", e."poster_key"
FROM "exercise_copy" c JOIN "exercises" e ON e."id" = c."old_id";
--> statement-breakpoint
INSERT INTO "exercise_categories" ("exercise_id", "category_id")
SELECT c."new_id", ec."category_id"
FROM "exercise_copy" c JOIN "exercise_categories" ec ON ec."exercise_id" = c."old_id";
--> statement-breakpoint
DROP TABLE "exercise_copy";
--> statement-breakpoint
DELETE FROM "exercises" WHERE "studio_id" IS NULL;
--> statement-breakpoint
ALTER TABLE "exercises" ALTER COLUMN "studio_id" SET NOT NULL;
