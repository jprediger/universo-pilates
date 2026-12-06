# Universo Pilates

**Mobile-first** web app. Runs in the browser now; will be packaged as a native app later without a rewrite.

## Product

Used by **instructors** only (for now). A **studio** (institution) has many instructors. Students, custom exercises and workouts belong to the **studio**: every instructor of the studio can see and edit them.

An instructor:

- manages students: name (required), phone, birth date, notes, plus simplified health notes in an "Observações" tab;
- creates exercises: name, photo, optional video, description, categories, and one **apparatus** (Cadillac, Reformer, Ladder Barrel, Chair, Solo, Aeropilates);
- builds workouts for students: a workout is an **ordered list of exercises + a notes field + the apparatus the class uses** (which filter the exercise picker). Nothing else (no sets/reps/load; this is Pilates, not weight training). A workout belongs to one student (a student has many); "duplicate to another student" is allowed. No shared templates.
- **Workouts are per class:** the instructor usually creates a new workout for each class. The student's **current workout is always the latest one**; if no new one was created, class mode opens the latest. A new workout starts with no exercises (notes and apparatus come from the latest). Older workouts are listed as history, newest first.

The instructor shows the workout on their own phone during class. Students have no access to the system.

- Exercises **always belong to a studio**. Each new studio starts with a copy of a **starter set** of ~20–30 classic Pilates exercises (mat and apparatus) with pt-BR descriptions, categories and placeholder images. They are only a starting point: the studio edits and archives them like any other exercise. Changing the starter set later never touches existing studios.
- **Deletion:** exercises are **archived** (hidden from the library, still shown in existing workouts). Students (with their workouts) and workouts are **hard-deleted** (LGPD). The UI always asks for confirmation.
- Categories (type/goal) live in a table seeded with `Stretching` and `Strength`; no UI to edit them yet. An exercise can have several categories. Exercise lists can be filtered by category.
- **Instructor admins:** an instructor can be an admin (`isAdmin`). Only admins see *Instrutores* (in the profile menu, not a tab): they invite instructors by e-mail and remove them. No e-mail is sent yet: an invite is a single-use link (7 days) the admin shares by hand (WhatsApp); whoever opens it sets their name and password and is logged in. The same kind of link resets a forgotten password. Login stays one step (e-mail + password). Studios are still created, and admins made, with the CLI script; there is no other admin panel.
- No offline support beyond the basic PWA cache.

### Screens (MVP)

Bottom navigation with two tabs: **Alunos** | **Exercícios**.

1. Login.
2. Students: list with search → student detail with tabs *Dados*, *Observações*, *Treinos*. The *Treinos* tab lists the student's workouts and is where a new workout is created.
3. Exercise library: thumbnail grid, search by name, filter by category.
4. Create/edit exercise.
5. Workout builder: add exercises from the library, reorder by drag.
6. **Class mode:** full-screen workout, one exercise at a time, swipe to advance (large photo/video, name, description). This is the most important screen in real use.

### Visual identity

Reference image: `docs/brand/logo-reference.png` (full logo, horizontal logo, square app icon). Palette: the greens from the logo plus white, sampled from the image:

- forest green `#294A34` (primary)
- sage green `#748C6A` (secondary)
- light sage `#CED4C4` (accents, icon leaf)
- white

- Light theme: white background `#FFFFFF`, white cards separated by borders.
- Dark theme: neutral warm near-black background (~`#141413`) and surfaces, not green; green only as an accent (primary, active states), lightened for contrast.

Light **and** dark themes from day one, following the system setting. Define colors only as shadcn CSS variables (`:root` and `.dark`); never hard-code hex values in components. Keep WCAG AA contrast.

Fonts, self-hosted via `@fontsource-variable` (no Google Fonts CDN, so they work inside Capacitor): **Fraunces** for headings, **DM Sans** for body text.

Logo SVGs will be supplied later by the owner. Until then, use `docs/brand/logo-reference.png` crops as placeholders; PWA icons and favicon will be generated from the final SVG.

## Stack

- **Language:** TypeScript everywhere. No plain JS files.
- **Lint/format:** Biome, with strict best-practice rules.
- **Repo:** pnpm workspaces monorepo: `apps/web`, `apps/api`, `packages/shared`.
- **Frontend:** React + Vite (SPA) + shadcn/ui (Tailwind), React Router, TanStack Query, react-hook-form.
- **Backend:** Node + Fastify with `fastify-type-provider-zod`.
  - Layout by feature, no controller/service/repository layers: one folder per feature under `apps/api/src/` (`auth/`, `media/`, `exercises/`, `students/`, `workouts/`…) with a `routes.ts` Fastify plugin that queries Drizzle directly. Pure logic worth testing goes in its own file in that folder, with the `*.test.ts` next to it.
  - The `src/` root holds only infrastructure: `server.ts`, `app.ts` (registers plugins; public vs `requireAuth` scope), `env.ts`, `db.ts`, `schema.ts` (all tables, single file), `errors.ts`, `cli.ts`, `seed.ts`.
  - Dependencies (`db`, `mediaDir`…) reach plugins through their register options, not module globals.
- **Contract:** Zod schemas in `packages/shared` validate both API input and web forms. Types come from them; no OpenAPI codegen.
- **Database:** PostgreSQL + Drizzle ORM (SQL migrations via drizzle-kit).
- **Media:** uploaded files stored on the API's local disk (Docker volume).
  - Photos: `sharp` generates two webp versions, `thumb` (~320px, lists) and `display` (~1280px, detail), and the original is discarded.
  - Videos: the original is stored as uploaded (no transcoding). The phone captures a poster frame (canvas) and uploads it with the video. Served with HTTP Range support; `<video preload="none">`.
  - Video previews: after an upload the API makes, in the background with `ffmpeg` (one job at a time), a short silent ~320px loop `<id>-preview.mp4` for exercise grids; on start it makes any that are missing. Lists show the poster until it exists.
  - Files get unique immutable names and `Cache-Control: private, max-age=31536000, immutable`.
- **Tests:** Vitest (web and api), unit tests only. No integration/E2E tests.
- **Deploy:** Dockerfiles + `docker-compose.yml` (postgres, api, web), self-hosted on a homelab behind Cloudflare (free plan), which terminates HTTPS. A `cloudflared` tunnel service is in the compose file under an optional profile, with its token in `.env`. Cloudflare free caps requests at 100 MB.
- **Native packaging:** PWA now, Capacitor later (wraps the same web build).

## Security

- **Auth:** email + password, hashed with argon2; rate-limited login. Sessions stored in the database and sent in an `httpOnly`, `Secure`, `SameSite=Lax` cookie. Never store tokens in localStorage. (Capacitor later: `CapacitorHttp` keeps cookies natively.)
- **Same origin:** the `web` container (nginx) serves the SPA and proxies `/api` to the API. No CORS.
- **Tenant isolation:** every query for studio-owned data filters by the logged-in user's studio. Never trust a studio or instructor id sent by the client.
- **Health data is sensitive (LGPD):** never log it, never include it in error messages or exports.
- **Uploads:** check the file type by its content (magic bytes), not by the extension. Photos: jpeg/png/webp ≤ 5 MB, resized on the phone before upload (~1600px webp). Videos: mp4/webm, or QuickTime from iPhones (stored as `.mp4`), ≤ 50 MB. Media is served only to logged-in users of the owning studio.

## Rules

- **English only** in the repo: code, identifiers, comments, commits, docs. UI text shown to users is Portuguese (pt-BR), without i18n.
- **Run `pnpm validate` after every change** and fix everything it reports before calling the work done. It runs, stopping at the first failure: `biome check` (warnings fail) → `tsc --noEmit` → `vitest run` → `build` → `drizzle-kit check`.
- **Mobile first:** base styles target small screens (~360px); add breakpoints (`sm:`, `md:`…) only to scale up. Touch targets ≥ 44px.
- **Capacitor-safe:** the frontend is a static SPA that talks to the API only over HTTP/JSON. No SSR, no Next.js.
- **Design system:** follow `docs/design-system.md` for UI patterns (header ⋮ menu for page actions, sheets, lists, loading/empty states…) and update it when a pattern changes.
- **Components:** reach for a shadcn/ui component before writing one. shadcn components live in the repo and may be edited; don't wrap them without a reason.
- **Browser APIs** (camera, storage, notifications…): access them through one module, so they can be swapped for Capacitor plugins later.
- **Commits:** one line only, no body. Lowercase imperative subject in English, no type prefix, no trailing period (e.g. `add dev-only postgres compose file`). Never add `Co-Authored-By` or "Generated with" trailers, for humans or AI. This overrides any tool's default attribution.

## Implementation plan

Work follows `docs/implementation-plan.md` (deliverables, data model, API routes). Tick its checkboxes as tasks land.

## Decisions

Product and architecture decisions above were settled with the owner. Smaller technical details (Node LTS version, folder layout inside each app, library versions, implementation order) are left to the implementer, as long as they follow this file. Product behavior not described here: ask.
