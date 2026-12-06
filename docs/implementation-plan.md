# Implementation plan

Initial build of Universo Pilates, split into 8 deliverables. Read `CLAUDE.md` first: it holds the product rules and constraints this plan implements.

Every deliverable:

- ends with `pnpm validate` green;
- is usable on a phone (360px) in both light and dark themes;
- is one commit (or PR), in English;
- ticks its checkboxes here when done.

## Technical baseline

Decisions the owner delegated to the implementer.

| Area | Choice |
|---|---|
| Node | 24 LTS (`.nvmrc`, `engines`, Docker images) |
| Package manager | pnpm (workspaces) |
| TypeScript | `strict`, `noUncheckedIndexedAccess`, shared `tsconfig.base.json` |
| Web | Vite, React, Tailwind v4, shadcn/ui, React Router, TanStack Query, react-hook-form + `@hookform/resolvers/zod`, `sonner` (toasts) |
| Reorder / swipe | `@dnd-kit/sortable` (workout builder), shadcn `Carousel` (Embla) for class mode |
| PWA | `vite-plugin-pwa` |
| Fonts | `@fontsource-variable/fraunces` (headings), `@fontsource-variable/dm-sans` (body) |
| API | Fastify, `fastify-type-provider-zod`, `@fastify/cookie`, `@fastify/rate-limit`, `@fastify/multipart`, `@fastify/static` (media with Range support) |
| DB | PostgreSQL 17, Drizzle ORM, `postgres` (postgres.js) driver, drizzle-kit migrations |
| Passwords | `@node-rs/argon2` (prebuilt, works on Alpine) |
| Media | `sharp` (photos), `file-type` (magic-byte check) |
| Containers | `node:24-alpine` (api), `nginx:alpine` (web), `postgres:17-alpine`, `cloudflare/cloudflared` |

### Repository layout

```
apps/
  api/        Fastify app, Drizzle schema, migrations, seed, CLI
  web/        Vite SPA
packages/
  shared/     Zod schemas + inferred types used by api and web
docs/
docker-compose.yml
biome.json
```

### Data model

All ids are UUIDs (`gen_random_uuid()`); all tables have `created_at`.

```
studios             id, name
instructors         id, studio_id → studios, name ('' while invited), email (unique, stored lowercase),
                    password_hash (null while invited), is_admin, link_token_hash (sha256, unique),
                    link_expires_at
sessions            id (sha256 of the token), instructor_id → instructors (cascade), expires_at
categories          id, slug ('stretching' | 'strength'), name (pt-BR label)
exercises           id, studio_id → studios, name, description, apparatus (one of the shared
                    APPARATUS list, not null),
                    photo_key, video_key, poster_key (all nullable), archived_at, updated_at
exercise_categories exercise_id → exercises (cascade), category_id → categories; PK (both)
students            id, studio_id → studios, name, phone, birth_date, notes, health_notes,
                    responsible_instructor_id → instructors (set null), updated_at
workouts            id, studio_id → studios, student_id → students (cascade),
                    created_by → instructors (set null), instructor_id → instructors (set null,
                    who conducted the class), date (class date, not null),
                    notes, apparatus (text[], empty = any), created_at, updated_at
workout_exercises   workout_id → workouts (cascade), position, exercise_id → exercises (restrict);
                    PK (workout_id, position)
```

- Every exercise belongs to a studio. `create-studio` copies the starter set (`apps/api/src/seed.ts`) into the new studio; the API start only upserts the categories.
- Exercises are archived, never deleted (`restrict` on `workout_exercises` enforces it).
- `health_notes` is sensitive: excluded from logs (Fastify serializers/redaction) and from list responses.

### API

All routes under `/api`. JSON only, except uploads (multipart). Every route except login and health requires a session; every studio-owned query filters by `session.instructor.studio_id`.

| Method | Route | Notes |
|---|---|---|
| GET | `/health` | DB ping |
| POST | `/auth/login` | rate-limited (5/min per IP + email) |
| POST | `/auth/logout` | |
| GET | `/auth/me` | instructor + studio name + `isAdmin` |
| POST | `/links/lookup` | public, rate-limited; `{ token }` → e-mail, studio, invite or reset |
| POST | `/links/accept` | public, rate-limited; `{ token, name?, password }` → sets the password, logs in |
| GET | `/categories` | |
| GET | `/instructors` | studio's active instructors (id, name), for the pickers |
| GET | `/admin/instructors` | admin; everyone in the studio, invited first |
| POST | `/admin/instructors` | admin; invite by e-mail → link token (409 if the e-mail exists) |
| POST | `/admin/instructors/:id/link` | admin; new invite link (invited) or password link (active) |
| DELETE | `/admin/instructors/:id` | admin; hard delete, not yourself |
| GET | `/exercises?q=&category=&apparatus=reformer,chair` | studio's, not archived |
| GET | `/exercises/:id` | |
| POST | `/exercises` | |
| PATCH | `/exercises/:id` | 404 for other studio or archived |
| POST | `/exercises/:id/archive` | |
| POST | `/uploads/photo` | multipart `file` → `{ photoKey }` |
| POST | `/uploads/video` | multipart `file` + `poster` → `{ videoKey, posterKey }` |
| GET | `/media/:scope/:file` | `scope` = studio id; must match session studio |
| GET | `/students?q=` | no `health_notes` |
| GET/PATCH/DELETE | `/students/:id` | |
| POST | `/students` | |
| GET | `/students/:id/workouts` | latest `date` first (then `created_at`), with date, notes, exercise count and the first 4 exercise names |
| POST | `/students/:id/workouts` | `{ date, instructorId, notes, exerciseIds[] }` |
| GET/PATCH/DELETE | `/workouts/:id` | GET includes exercises in order |
| POST | `/workouts/:id/duplicate` | `{ studentId }`; keeps the source's date |

Errors use one shape: `{ error: { code, message } }`, message in pt-BR for display.

---

## Deliverable 1: Foundation

**Goal:** an empty but deployable app: the shell renders on a phone, the API answers, everything runs in Docker.

### Tasks

- [x] Root: `pnpm-workspace.yaml`, `.nvmrc` (24), `tsconfig.base.json`, `.gitignore`, `.editorconfig`, `.env.example`.
- [x] Biome: `biome.json` with recommended rules plus stricter ones (no `any`, no non-null assertion, unused imports/vars as errors, sorted imports). Formatter on.
- [x] `pnpm validate` at the root, stopping at the first failure:
  `biome check --error-on-warnings` → `pnpm -r typecheck` → `pnpm -r test` → `pnpm -r build` → `pnpm --filter api db:check` (drizzle-kit check; added in deliverable 2).
- [x] `packages/shared`: Zod installed, one example schema, built/consumed as TS source (no build step needed for Vite; api compiles it).
- [x] `apps/api`: Fastify with Zod type provider, `GET /api/health`, env loading validated with Zod (fail fast on missing vars), structured logging with redaction list prepared.
- [x] `apps/web`:
  - Vite + React + Tailwind v4 + shadcn init.
  - Theme tokens in `index.css`: light (white `#FFFFFF` background and cards, forest `#294A34` primary, sage `#748C6A`, light sage `#CED4C4`) and dark (neutral warm near-black `#141413` background, lightened greens as accents only). System preference via `prefers-color-scheme`, toggled with the `.dark` class.
  - Fonts: Fraunces for headings, DM Sans for body.
  - App shell: top bar with logo placeholder (crop of `docs/brand/logo-reference.png`) and bottom navigation **Alunos | Exercícios** with empty pages. Safe-area insets (`env(safe-area-inset-*)`) for notched phones and future Capacitor.
  - TanStack Query client and React Router set up; a typed `api` fetch helper (`credentials: 'include'`, error shape parsing).
  - `src/platform/` module as the single place for browser APIs (empty for now, exists so the rule has a home).
- [x] One Vitest test in each package so the pipeline is real.
- [x] Docker:
  - `apps/api/Dockerfile` multi-stage on `node:24-alpine`.
  - `apps/web/Dockerfile`: build → `nginx:alpine` with `nginx.conf` (SPA fallback to `index.html`, proxy `/api` to `api:3000`, `client_max_body_size 60m`, gzip, long cache for hashed assets, no cache for `index.html`).
  - `docker-compose.yml`: `postgres` (volume `pgdata`), `api` (volume `media`), `web` (exposes one port), `cloudflared` under profile `tunnel` with `TUNNEL_TOKEN` from `.env`.
- [x] `README.md`: how to run in dev and in Docker, and a backup note (`pgdata` + `media` volumes).

### Acceptance

- `pnpm validate` passes.
- `docker compose up` → opening the web port shows the shell; `/api/health` returns ok.
- At 360px the bottom nav is reachable with the thumb, targets ≥ 44px; dark mode follows the system.

---

## Deliverable 2: Database and login

**Goal:** an instructor created via CLI can log in on the phone and stay logged in.

### Tasks

- [x] Drizzle setup in `apps/api`: schema for `studios`, `instructors`, `sessions`; `db:generate`, `db:migrate`, `db:check` scripts. Migrations run automatically on API start.
- [x] CLI (`pnpm --filter api cli <command>`), also runnable inside the container:
  - `create-studio <name>`
  - `create-instructor --studio <id> --name <name> --email <email> [--admin]` (prompts for password, never as an argument)
  - `make-admin <email>`
  - `reset-password <email>` (prompts)
  - `list-studios`
- [x] Auth:
  - Login: argon2 verify, constant-time behavior for unknown emails, rate limit.
  - Session: 32 random bytes as token; DB stores only its sha256; cookie `sid`, `httpOnly`, `Secure` (off only in dev), `SameSite=Lax`, `Path=/api`, 30 days, sliding renewal.
  - `requireAuth` hook that loads instructor + studio onto the request; `request.studioId` is the only studio id routes may use.
  - Logout deletes the session row and clears the cookie.
  - CSRF: `SameSite=Lax` plus rejecting non-JSON bodies on mutating routes (except the multipart upload routes).
- [x] Shared Zod schemas: login input, `me` response.
- [x] Web:
  - Login screen (brand logo, email, password, error toast).
  - Route guard: `GET /auth/me` via TanStack Query; unauthenticated → login.
  - Logout in a profile/menu sheet in the top bar.
- [x] Unit tests: token hashing, session expiry/renewal logic, input schemas.

### Acceptance

- Create a studio and instructor with the CLI, log in on the phone, reload: still logged in.
- Wrong password shows a pt-BR error; the 6th fast attempt is rate-limited.
- Cookie is not readable from `document.cookie`.

### Status

Done (`51b097d`). Acceptance verified in Chrome at 360px (mobile emulation) and with curl; the `Secure` cookie was checked on the production image. Not yet tried on a real phone or behind Cloudflare.

Follow-ups:

- [ ] Add a second, IP-only login rate limit (e.g. 20/min) against password spraying; the IP + email key lets one IP try one password on many emails.
- [ ] Give `cloudflared` a static IP on a fixed compose subnet and trust only that IP in nginx (`set_real_ip_from`). Today the whole Docker range is trusted, so traffic through Docker's userland proxy (host, Docker Desktop/WSL) can forge `CF-Connecting-IP`. Do it before enabling the tunnel.

---

## Deliverable 3: Exercises and media

**Goal:** a browsable exercise library with the seed, plus creating exercises with photo and video.

### Tasks

- [x] Schema: `categories`, `exercises`, `exercise_categories`. Seed script (idempotent, runs after migrations) inserting the 2 categories and ~20–30 classic exercises (mat and apparatus: The Hundred, Roll Up, Single Leg Circle, Rolling Like a Ball, Swan, Saw, Spine Stretch, Mermaid, Footwork on the Reformer…), pt-BR descriptions, categories, no media (placeholder in the UI).
- [x] Media storage (`/data/media`, the `media` volume):
  - Layout: `/data/media/<studioId>/<uuid>-<variant>.<ext>`.
  - `POST /uploads/photo`: magic-byte check (jpeg/png/webp), ≤ 5 MB, `sharp` → `thumb` (320px) and `display` (1280px) webp, original discarded. Returns one key; variants derive from it.
  - `POST /uploads/video`: magic-byte check (mp4/webm/QuickTime, QuickTime stored as `.mp4`), ≤ 50 MB, streamed to disk (never buffered in memory); poster image processed like a photo.
  - `GET /media/:scope/:file`: auth + scope check, Range support, `Cache-Control: private, max-age=31536000, immutable`.
  - Keys are validated with a strict regex before touching the filesystem (no path traversal).
  - `shortcut:` uploads not attached to an exercise stay on disk as orphans; add a cleanup job if disk usage matters.
- [x] Exercise routes (see API table) with tenant checks. Starter exercises are copied into each new studio and fully editable (changed after review: there is no global read-only seed).
- [x] Web:
  - `src/platform/media.ts`: pick/capture photo (file input with `accept` and `capture`), resize to ~1600px webp in a canvas before upload, capture a video's first frame as the poster.
  - Library: thumbnail grid (2 columns on phones), search box (debounced), category filter chips, infinite or simple list, lazy-loaded images with fixed aspect ratio (no layout shift), placeholder for missing photos.
  - Exercise detail: display photo, video with poster and `preload="none"`, description, categories. Edit/archive only for studio exercises.
  - Create/edit form: name, description, categories (multi-select chips), photo, optional video; upload progress.
  - Archive with confirmation dialog.
- [x] Unit tests: file type/limit validation, media key regex, client resize dimensions calculation, exercise schemas.

### Acceptance

- A studio created with the CLI starts with the starter exercises; filter by Alongamento/Força works.
- A photo taken on the phone uploads, and the list loads the small thumb (check the network tab).
- A video plays with seeking (Range) and shows its poster before playing.
- Another studio's instructor gets 404 for the exercise and its media.

### Status

Done, not yet committed. Verified in Chrome at 360px (mobile emulation, light and dark) against the dev database: seed library and Alongamento/Força filter, search, create/edit/archive, a JPEG resized on the client and uploaded (grid loads `-thumb.webp`), a WebM recorded in the browser uploaded with its captured poster, playback and seeking (`206` Range), and `404` for another studio's exercise and media. The production image was built once to check `sharp` on Alpine (upload + thumb served). Not yet verified: a fresh `docker compose up` of the full stack, a real phone camera, and MP4 from a phone.

Notes:

- iPhones record `.mov` (QuickTime) by default: accepted and stored as `.mp4` (same container). HEVC videos may not play on non-Apple devices; "Most Compatible" in the iPhone camera settings records H.264.
- Photo is optional on an exercise (CLAUDE.md lists only the video as optional); confirm with the owner.

---

## Deliverable 4: Students

**Goal:** the instructor manages the studio's students.

### Tasks

- [x] Schema: `students`.
- [x] Routes: list (search by name, no `health_notes`), get, create, update, delete (hard delete, cascades workouts).
- [x] Logger redaction for `health_notes` and `notes`.
- [x] Web:
  - Students tab: list with search, empty state, floating "Novo aluno" button.
  - Student detail with tabs **Dados** (name, phone with tap-to-call/WhatsApp link, birth date/age), **Observações** (notes + health notes), **Treinos** (placeholder until deliverable 5).
  - Create/edit forms; delete with a confirmation that says the workouts go too.
- [x] Unit tests: student schemas (phone normalization, birth date not in the future).

### Acceptance

- Full create → edit → delete cycle on the phone.
- `health_notes` never appears in API logs or the list response.

### Status

Done. API checked with curl against the dev database (create with phone/date normalization, search, validation, edit, delete → 404; health notes absent from the list and the log). Verified in Chrome at 360px (light and dark): create, Dados/Observações/Treinos tabs, tel/WhatsApp links, age, delete with confirmation (workouts deleted too). Not yet tried: editing in the browser, a real phone.

Notes:

- Phone rule: digits only, DDD + number (10 or 11 digits); a leading `55` country code is dropped. Links use `tel:+55…` and `https://wa.me/55…`. Foreign numbers are not supported.
- Drizzle puts query parameters in its error message, so the error handler logs the cause instead (`loggableError`), and Postgres `detail`/`parameters` are redacted.

---

## Deliverable 5: Workouts

**Goal:** the instructor builds a workout per class, and the latest one is always at hand.

### Tasks

- [x] Schema: `workouts`, `workout_exercises`.
- [x] Routes: list per student (newest first), get, create, update (notes + full ordered exercise list, replaced in one transaction), delete, duplicate to another student of the same studio.
- [x] Web:
  - **Treinos** tab: latest workout highlighted at the top ("Treino atual") with a "Iniciar aula" button (class mode, deliverable 6), history below with date and exercise count.
  - "Novo treino": opens the builder with no exercises, keeping the latest workout's notes and apparatus (empty if none).
  - Builder: ordered list with drag handles (`@dnd-kit`, touch sensors), remove item, "Adicionar exercício" opens the library as a picker (same search/filter), notes field, save.
  - Workout detail: ordered exercises, notes, actions edit / duplicate to another student / delete (with confirmation).
- [x] Unit tests: reorder helper, "copy latest" logic, workout schemas (at least one exercise).

### Acceptance

- Create a workout, reorder by dragging on a real phone, save, reopen: order kept.
- "Novo treino" starts from the previous workout.
- Archived exercises still show in old workouts but not in the picker.

### Status

Done. Migration `0004_workouts`. API checked with a script against the dev database (create, validation, other-studio student/workout/exercise → 404/400, list newest first with counts, archive rules, duplicate, delete, cascade from student delete). Verified in Chrome at 360px (light and dark): picker, mouse drag reorder kept after save, "Treino atual", "Novo treino" copying the latest. Not yet tried: drag on a real phone, edit/duplicate/delete of a workout in the browser.

Class date (migration `0005_workout_date`, backfilled from `created_at` in America/Sao_Paulo): each workout has a `date` ("Data da aula" in the builder, today by default, 2000 up to a year ahead). The current workout is the one with the latest date, even a future one. The Treinos tab is now a list of cards (date, relative day, first exercise names; the first card highlighted with notes and "Iniciar aula", the others with a play button); the separate history list is gone.

Notes:

- Web routes: `/alunos/:id/treinos/novo`, `/treinos/:id`, `/treinos/:id/editar`; the Alunos tab stays active on `/treinos/…`.
- Archived exercises: a saved list may keep the archived exercises the workout already had, but can't add new ones (400). "Novo treino" drops them from the copy; duplicating copies the workout exactly, archived ones included.
- The same exercise may appear more than once (positions are the key; builder items get their own keys).
- Duplicating to the workout's own student is rejected (400).
- "Iniciar aula" opens class mode (deliverable 6) on the latest workout.

---

## Deliverable 6: Class mode

**Goal:** the screen the instructor actually uses during class.

### Tasks

- [x] Full-screen route (`/aula/:workoutId`), no bottom nav, keeps the screen on (Wake Lock API via `src/platform/`, ignored where unsupported).
- [x] One exercise per slide with swipe (shadcn Carousel), progress indicator (`3 / 8`), large display photo or video (tap to play), name, description, workout notes accessible from a button.
- [x] Preload the next slide's image; videos stay `preload="none"`.
- [x] Exit button returns to the student.
- [x] Opening class mode from a student without a new workout uses the latest one.

### Acceptance

- Smooth swipe on a mid-range Android phone; no layout jump between slides.
- Screen doesn't sleep during the class (where Wake Lock is supported).

### Status

Implemented. `GET /workouts/:id` now also returns each exercise's description, video and poster, so class mode needs one request. Wake lock unit-tested (unsupported, refused, re-acquired when visible, released on exit). A playing video pauses when the slide changes. Not yet verified on a real phone (swipe smoothness, wake lock).

Notes:

- Arrow keys only work once focus is inside the carousel (prev/next buttons from `md:`, or a video); nothing is focused automatically.

---

## Deliverable 7: PWA and polish

**Goal:** installable, fast and accessible.

### Tasks

- [x] `vite-plugin-pwa`: manifest (name, theme colors per scheme, `display: standalone`, portrait), service worker caching the app shell only (API and media stay network). Update prompt when a new version is deployed.
- [x] Icons and favicon: generated from the SVG mark (192, 512, maskable, apple-touch).
- [x] Accessibility pass: contrast (WCAG AA) in both themes, focus states, labels, tap targets.
- [x] Lighthouse mobile run: performance, accessibility, best practices, PWA; fix the findings.
- [x] Empty/loading/error states reviewed on every screen (skeletons, retry).

### Acceptance

- "Add to home screen" works on Android Chrome and iOS Safari, opening without browser chrome.
- Lighthouse mobile ≥ 90 on performance and accessibility.

### Status

Implemented. Checked with `vite preview` in Chrome at 360px (light and dark): the service worker precaches the build only (`/api/` is excluded from the navigation fallback and never cached), and a new build shows the "Nova versão disponível" toast, whose "Atualizar" activates it and reloads. axe found no WCAG A/AA violation on any screen in either theme, and no tap target is under 44px. Lighthouse mobile on `/login`: performance 90–91 (one cold run lower), accessibility 100, best practices 96. Not yet tried: installing on a real Android or iPhone, and the nginx image (it already serves `sw.js` and the manifest with `no-cache` and only `/assets/` with a long cache).

Notes:

- Icons: `pnpm --filter web icons` (`apps/web/scripts/generate-icons.ts`, sharp) renders `docs/brand/logo-mark.svg` as the square app icon of the reference (white U, light sage leaf on forest green). The favicon is a PNG (no `.ico`).
- Manifest `theme_color` is the light background; `<meta name="theme-color">` per color scheme in `index.html` must match `--background` in `index.css`.
- Routes other than login and the students list are lazy-loaded (React Router `lazy`). The first load is about 195 kB gzip of JS (React, router, Query, Zod), down from 232 kB; dnd-kit is only in the workout builder chunk and Embla only in class mode.
- Contrast: inactive tabs used `text-foreground/60` (3.8:1 in light) and now use `text-muted-foreground`; light `--muted-foreground` darkened to pass on `--accent` too; input borders darkened to 3:1 in both themes, light `--ring` set to the primary green, and the default focus outline is now the full ring color instead of 50%.
- Query errors show the message plus "Tentar novamente" everywhere (`components/QueryError.tsx`).

---

## Deliverable 8: Motion

**Goal:** the app feels native: pages push and pop like iOS/Android, touches give feedback, class mode feels like Stories. Short (150–300 ms), never in the way during class.

### Approach

- **No animation library.** Same-document View Transitions API through React Router (`viewTransition` on `Link`/`navigate`, `useViewTransitionState`), CSS, `tw-animate-css` (already installed) and Embla (already drives class mode). Unsupported browsers navigate instantly, as today.
- One easing for movement, iOS-like: `cubic-bezier(0.32, 0.72, 0, 1)`. Defined once in `index.css`.
- `prefers-reduced-motion: reduce` turns all of it off (one global rule for view-transition pseudo-elements and `animate-*`).

### Tasks

- [x] **Push/pop between pages** (iOS Settings, WhatsApp). Deeper page slides in from the right while the old one shifts ~30% left and dims; back does the reverse (React Router replays the transition in reverse on POP, including the browser/Android back gesture).
  - `viewTransition` on every forward `Link` and `navigate()` (lists → detail, detail → edit, save → detail, workout card → workout).
  - Direction from a pure `navDirection` in `src/lib/navMotion.ts` (unit-tested): to/from class mode → cover; a bottom-tab tap → fade; other PUSH → forward; POP and REPLACE (save, delete, back from a deep link) → back; same page (query-string tabs) → tab. Set as `data-nav` on `<html>` from a `router.subscribe` registered before the RouterProvider mounts, so it lands before the transition starts; read by the `::view-transition-*` CSS.
  - Top bar and bottom nav get their own `view-transition-name`, so they stay put while the content slides (the title crossfades).
- [x] **Tab switch** (Alunos ↔ Exercícios): plain crossfade, ~150 ms, no slide (Instagram, iOS).
- [x] **Class mode enters as a full-screen cover:** slides up on open, down on exit (iOS modal).
- [x] **Shared element** (Google Photos, App Store): the tapped exercise thumbnail in the library grows into the detail photo. The name is set only on the tapped card via `useViewTransitionState`, so repeated exercises (e.g. in a workout) never share a name.
- [x] **Student detail tabs** (Dados / Observações / Treinos): the active indicator slides between tabs and the content crossfades, by passing `viewTransition` to the existing `setParams` call and naming the indicator.
- [x] **Class mode, Stories style:**
  - Segmented progress bar at the top (one segment per exercise, filled up to the current one, animated fill); keep `3 / 8` as the `aria-live` text.
  - Short haptic tick when the slide changes.
  - Slides fade/scale slightly as they leave (Embla `scroll` event, opacity tween), so the swipe feels physical.
- [x] **Press feedback:** `active:scale-[0.97]` on `Button` (shadcn base class) and exercise cards; full-width list rows highlight (`active:bg-accent`) instead, as iOS lists do.
- [x] **List entrance:** rows/cards fade and rise in a short cascade (`animate-in fade-in slide-in-from-bottom-2`, 30 ms steps, capped at ~10 items) only when the list replaces a skeleton, not on every revisit from cache.
- [x] **Haptics module:** `src/platform/haptics.ts` (`navigator.vibrate`, no-op where unsupported, e.g. iOS Safari; Capacitor Haptics later). Used on: class mode slide change, workout builder drop, confirming a delete or an archive.
- [x] Unit tests: `navDirection`, haptics no-op when unsupported.

### Acceptance

- On a real phone (Android Chrome and iOS Safari 18+): push, pop (button and back gesture), tab fade, class mode cover and the exercise photo morph all run smoothly at 60 fps in both themes.
- With reduced motion enabled, navigation is instant and nothing animates.
- No animation delays a tap: the next screen is interactive as soon as the transition ends (≤ 300 ms).

### Status

Implemented. Not yet verified on a real phone (smoothness, iOS back swipe, haptics on Android).

Notes:

- React Router 8 deprecates its `viewTransition` option in favor of React's `<ViewTransition>`, but React skips view transitions for `popstate`, so the back button (`navigate(-1)`) and the Android back gesture would not animate. The router's option still works and replays transitions on back, so it stays until React covers that.
- iOS Safari animates its own edge back swipe; `popstate.hasUAVisualTransition` turns ours off then, so it never plays twice.
- The thumbnail-to-photo morph is only full when the exercise detail is already cached; on a first visit the thumbnail morphs into the loading placeholder.
- `navigator.vibrate` does nothing on iOS Safari; Capacitor Haptics will cover it.
- POP always slides back, even right after a tab switch (Android back from `/alunos/1` to `/exercicios` slides instead of fading).
- The page-header back button, when the page was opened directly (no history), now replaces the entry with the fallback instead of pushing it.

---

## Instructors on students and workouts

- [x] Student: optional "Instrutor responsável" (studio instructor), in the form and the *Dados* tab.
- [x] Workout: required "Instrutor da aula", defaulting to the logged-in instructor ("Novo treino" doesn't copy it); shown on the Treinos cards and the workout detail. Duplicating keeps it. Migration `0006_instructors` backfills it from `created_by`.
- [x] Both ids must be an instructor of the studio (400 otherwise). A removed instructor leaves them null.

---

## Instructor invites

- [x] `isAdmin` on instructors; migration `0008_instructor_invites` makes the first instructor of each existing studio admin. CLI: `create-instructor --admin`, `make-admin`.
- [x] Invites and password links: a random token, only its sha256 stored on the instructor (one active link each, a new one replaces it), 7 days, single use. The web link is `/convite#<token>`: the fragment never reaches the server, and the API takes the token in the body, so it stays out of access logs.
- [x] Accepting sets the name (invite) and password, ends other sessions, and logs in. Invited instructors can't log in or be picked as responsible / class instructor.
- [x] *Instrutores* page (`/instrutores`), from the profile menu, admins only: list with Admin chip and "Convite pendente", "Convidar instrutor" sheet that ends with the link (Compartilhar via the share sheet, or Copiar), ⋮ per instructor (new link / password link, cancel invite / remove, with confirmation).

---

## Apparatus

- [x] Exercise: required "Aparelho", exactly one of Cadillac, Reformer, Ladder Barrel, Chair, Solo (`mat`), Aeropilates (fixed list in `packages/shared`, no table). Shown on the detail. Library and picker filters (apparatus, category) live in a "Filtros" bottom sheet behind a button next to the search; active ones show as removable chips (`?aparelho=`, `?categoria=`). Migration `0007_apparatus` sets the starter exercises by name and every other existing exercise to Solo.
- [x] Workout: "Aparelhos da aula" (multi-select, saved, copied into the next workout and by duplicate). The "Adicionar exercício" picker lists only exercises on those apparatus (all when none), with chips to narrow to one.

---

## Later (out of scope now)

- Capacitor packaging (`CapacitorHttp` for cookies, native camera plugin behind `src/platform/`).
- Video compression with ffmpeg (the original; short grid previews already exist).
- Orphan media cleanup.
- Student access, shared links, PDF export.
- Sending invite / password e-mails (needs a domain), category editing, exercise templates.
