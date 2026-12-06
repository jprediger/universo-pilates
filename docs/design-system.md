# Design system

How the web app (`apps/web`) looks and behaves. Brand, palette, fonts and the product rules are settled in `CLAUDE.md`; this file covers the UI patterns built on top of them. Follow it when adding or changing screens, copy the closest existing screen instead of inventing a variant, and update this file when a pattern changes.

## Principles

- **Phone first, one hand, during class.** Base styles target ~360px; breakpoints (`sm:`, `md:`) only scale up (e.g. the exercise grid goes from 2 to 4 columns).
- **Calm and clean.** White cards with borders, no shadows except on floating buttons and a row being dragged, green only for primary and active states. Few buttons on screen: one main action, the rest in the header ⋮ menu.
- **Native feel.** Bottom sheets instead of centered modals for pickers, the phone's own select and date pickers, page slides, haptic ticks, safe-area insets everywhere.
- **Same code for Capacitor later.** Browser APIs only through `src/platform/` (see its README); no hover-only interactions.

## Tokens

- **Colors** exist only as shadcn CSS variables in `src/index.css` (`:root` and `.dark`), exposed to Tailwind through `@theme inline`. Use Tailwind names (`bg-primary`, `text-muted-foreground`, `border`, `text-destructive`…); never hex values or Tailwind palette colors (`green-700`) in components.
- Extra tokens beyond shadcn's: `nav-inactive` (bottom nav icons) and `brand-sage` (logo leaf, same in both themes).
- Dark theme follows the system (`platform/theme.ts` toggles `.dark`). Every new token needs a value in both blocks and WCAG AA contrast in both.
- **Radius:** `--radius` is `0.75rem`. Cards, lists and skeletons use `rounded-xl`, bottom sheets `rounded-t-2xl`, the floating button `rounded-2xl`, chips `rounded-full`.
- **Type:** DM Sans for body (`font-sans`, the default) and Fraunces for headings (`font-heading`, applied to `h1`–`h4` in `index.css`). Tab root title: `h1 text-xl font-semibold`; sub-page title: the `PageHeader` (`text-lg font-semibold`); section title: `h2 text-base font-semibold`; secondary text: `text-sm text-muted-foreground`.
- **Icons:** `lucide-react` only. `size-5` in buttons and rows, `size-6` in bars; decorative icons get `aria-hidden`. Stroke weight is 1.75 everywhere, set globally on `.lucide` in `index.css`; don't set it per icon. A deliberate exception uses a `stroke-*` class (e.g. `stroke-3` on the selected check), never the `strokeWidth` prop, which the global rule overrides.
- **Spacing:** pages are a single column with `flex flex-col gap-4` (detail views `gap-5`); form fields `gap-5` between fields and `gap-2` inside a field.

## App shell

`src/AppShell.tsx` wraps every logged-in page except class mode.

- **Top bar:** on tab roots it has no background and shows only while the page is at the top (it blurs away once the page scrolls past its top padding); on sub-pages it is a solid sticky bar that never hides (bottom border once scrolled), so back is always reachable. Tab roots show the logo and the profile menu (a `DropdownMenu` with name, studio, e-mail, Instrutores for admins, and Sair). Sub-pages render `PageHeader` (`components/PageHeader.tsx`), which portals back button + title + optional `action` into the bar and hides the brand bar. Back goes back in history, or to `fallback` when the page was opened directly.
- **Bottom nav:** two tabs, Alunos and Exercícios. Workout pages (`/treinos/…`) keep Alunos active.
- **Insets:** side padding and safe-area insets come from the shell (`sideInsets`); full-bleed UI (sheets, fixed buttons, class mode) adds `env(safe-area-inset-*)` itself.
- **Brand:** `components/Logo.tsx` (`Logo`) draws the logo with theme colors, horizontal (top bar, splash) or `stacked` (login); size it with a width.
- **Public pages** (login, `/convite`): no shell, centered single column (`max-w-sm`) with the stacked logo on top.
- **Startup splash:** while the session is checked (`RequireAuth`), the screen shows only the large logo, centered.

## Components

Reach for `src/components/ui/` (shadcn, style `new-york`) first; add new ones with the shadcn CLI and fix their imports to `@/lib/utils`. Edit those files when the app needs it (e.g. menu items are 44px tall for touch) instead of wrapping them.

| Need | Use |
| --- | --- |
| Page actions (edit, duplicate, delete, archive) | `ActionsMenu` (⋮) in the `PageHeader` `action` slot |
| Actions on one row of a list (Instrutores) | `ActionsMenu` at the row's end, with a `label` naming the row |
| Share or copy a link | `shareLink` / `copyText` (`@/platform/share`): share sheet, clipboard as fallback |
| Other menus opened from a button | `DropdownMenu` |
| Confirm a destructive action | `AlertDialog`, action button `variant="destructive"` |
| Picking from a long list, filters, extra info | `Sheet side="bottom"` |
| Choice inside a form | `NativeSelect` (the phone's own picker) |
| Single-choice chips (filters, apparatus) | `ToggleGroup type="single" variant="outline"` with `chipClass` |
| Sections of one record | `Tabs` (student detail), tab kept in the URL (`?aba=`) |
| Swipe between items | `Carousel` (class mode) |
| Drag to reorder | `@dnd-kit` (workout builder) |
| Feedback after a mutation | `toast` from `sonner` (top-center) |
| Failed query | `QueryError` with "Tentar novamente" |
| Exercise photo / video | `ExerciseImage` (`thumb` in lists, `display` in details), `ExerciseVideo` (`loop`: muted autoplay, like a GIF, in place of a missing photo on the exercise detail; a tap shows the controls), `ExercisePreview` (grid tile of an exercise with a video and no photo: muted loop, plays only while on screen) |
| Exercise grid, search and filters | `ExerciseGrid`, `ExerciseFilters`, `exerciseCardClass` (`components/ExerciseBrowser.tsx`) |

## Actions

- **One main action per screen**, in the body: a full-width `Button size="lg"` (Salvar, Iniciar aula, Ver exercícios). On tab roots the create action is a floating button (`fixed`, `h-12 rounded-2xl shadow-lg`, above the bottom nav and the safe area), and the list gets `pb-20` so the last row stays clear.
- **Secondary and destructive actions live in the header ⋮ menu** (`ActionsMenu`), never as buttons at the bottom of the page. One menu per page, ordered Editar → other actions → destructive last with `variant="destructive"`. Hide the ⋮ when nothing is allowed (e.g. an archived exercise).
- A menu item that opens a dialog or sheet sets state in `onSelect`; render the dialog outside the menu and control it with `open`/`onOpenChange`. `ActionsMenu` is non-modal so focus isn't lost when the dialog opens.
- Other buttons: `variant="outline"` for secondary actions in the body (e.g. "Novo treino" inside a tab), `variant="ghost" size="icon"` in bars. Icon-only buttons need an `aria-label`.
- Every delete or archive asks for confirmation; the dialog says what is lost and whether it can be undone ("Esta ação não pode ser desfeita."). Call `tick()` (`@/platform/haptics`) when the user confirms.

## Forms

- `react-hook-form` + `zodResolver` with the schema from `@universo/shared`; the same schema validates the API. Submit with `form.handleSubmit` on a `<form noValidate>`.
- Each field: `Label htmlFor` → control → `FieldError` (`text-sm text-destructive`). Invalid controls get `aria-invalid` and `aria-describedby="<field>-error"`. Required fields show a red `*` (`aria-hidden`) and `aria-required`; hints go in the label as `font-normal text-muted-foreground` text.
- Use the right input type and keyboard: `type="tel" inputMode="numeric"`, `type="date"`, `type="search"`, `autoComplete`. Textareas `min-h-24`.
- Bottom sheets sit above the on-screen keyboard (`--keyboard-inset`, set by `platform/keyboard.ts`, because iOS keeps `fixed bottom-0` behind it). A sheet with a fixed height (`h-[80dvh]`) still shrinks to fit; don't override the sheet's `max-h` on a sheet with inputs.
- Submit button: `type="submit" size="lg"`, disabled while pending, label changes to the gerund ("Salvando…").
- After saving: update the detail cache with `setQueryData`, invalidate the lists, toast, then go back to where the user came from (`navigate(-1)` when editing, `replace` into the new record when creating).

## Lists and content

- **Search:** `Input type="search"` with a `Search` icon inside (`pl-10`), debounced with `useDebounced`; list searches live in the URL (`?q=`) so coming back keeps them.
- **Row lists:** `ul`/`ol` with `flex flex-col divide-y overflow-hidden rounded-xl border bg-card`. Each row is a `Link` or `button` with `min-h-14`/`min-h-16`, `px-4 py-2`, `hover:bg-accent focus-visible:bg-accent active:bg-accent`, `outline-none`, and a trailing `ChevronRight` when it navigates.
- **Cards:** `rounded-xl border bg-card`; tappable cards scale down on press (`active:scale-[0.97]`, see `exerciseCardClass`).
- **Chips:** `rounded-full px-3 py-1 text-xs font-medium` (`bg-primary` for the apparatus, `bg-secondary` for categories, `border` for a status like Arquivado). Removable active filters are 44px-tall primary chips with an `X`.
- **Loading:** skeletons with the `skeleton` utility (`index.css`: gray `--skeleton`, a shade darker than `--muted` so it reads on cards, with a `--skeleton-shine` band sweeping across) in the shape and size of the content, never spinners or `animate-pulse`. Items that replace a skeleton rise in with `entranceClass` + `entranceDelay(index)`; items shown from cache don't animate.
- **Empty:** `p` with `py-6`/`py-8 text-center text-muted-foreground`; distinguish "nothing found" (search active) from "nothing created yet".
- **Errors:** `QueryError` for queries; `toast.error(error.message)` for mutations (API messages are already pt-BR).

## Class mode

`pages/ClassModePage.tsx` is the most used screen and deliberately different: full screen over the shell (no top bar or bottom nav), screen kept on (`keepScreenOn`), one exercise per slide in a `Carousel`, stories-style progress segments plus a `n / total` counter, large media, haptic tick on each slide change, notes in a bottom sheet. Keep it distraction-free: no menus or editing here.

## Navigation and motion

- Every in-app `Link`/`navigate` passes `viewTransition`. `lib/navMotion.ts` picks the animation (`forward`/`back` slide, `fade` between tab roots, `tab` for tab switches, `cover-up`/`cover-down` into class mode); `index.css` styles it. The exercise thumbnail morphs into the detail photo.
- After deleting, navigate with `replace: true` so Back doesn't land on a page that no longer exists.
- State worth keeping on Back (search, open tab) lives in the URL search params.
- Icon motion: bottom nav tab icons play their animation on a tab switch (`data-animate`); the header profile icon plays the same bounce plus a greeting tilt when its menu opens (`data-state=open`). New bar icons follow the same pattern: `tab-bounce` plus one short motion that fits the icon, keyframes in `index.css`.
- Easing curves (`--ease-native`, `--ease-pop`, `--ease-spring`) are in `index.css`. Every animation sits behind `prefers-reduced-motion: no-preference` or `motion-safe:`/`motion-reduce:`.

## Copy (pt-BR)

- UI text in Portuguese, short and direct, sentence case: "Novo aluno", "Excluir treino", "Buscar por nome".
- Confirmation titles are questions ("Excluir aluno?"); the cancel button is "Cancelar" and the confirm button repeats the verb ("Excluir", "Arquivar").
- Success toasts are past participle + period: "Aluno cadastrado.", "Treino excluído.".
- Dates as `dd/mm/aaaa` (`formatBirthDate`, `formatWorkoutDate`); phones masked `(51) 99999-9999` (`maskPhone`). Use the ellipsis character `…`, not three dots.
- Never show health notes in toasts, errors or logs (LGPD).

## Accessibility

- Touch targets at least 44px (`size="icon"`, `size-11`, `min-h-11`).
- Icon-only buttons have a pt-BR `aria-label`; decorative icons and visual-only counters get `aria-hidden` with an `sr-only` or `aria-live` alternative when needed.
- Visible focus: `focus-visible:ring-[3px] focus-visible:ring-ring/50` or `focus-visible:bg-accent` on rows.
- Group related controls with `fieldset`/`legend`; sheets and dialogs always have a title (use `sr-only` for the description if it adds nothing).
