# M5 — UI/UX Overhaul & PeerSync Branding (design)

Status: approved by the user on 2026-12-11. Branch: `feat/m5-ui-overhaul`. Do not commit until the user has inspected the UI locally.

## Intent
PeerSync is shown in live technical-interview demos. The first 30 seconds decide the impression, and today the app still wears Slack's purple theme and Lato font, uses two different alert systems, and shows placeholder data ("17" participants, dummy avatars). M5 gives PeerSync its own identity, which borrows the calm, premium feel of the Halden "AI Teammate Hero" pattern, plus a polished chat shell, without destabilising the M1–M4 features.

## Goals
- An identity that doesn't read as Slack: a custom geometric SVG logo, the palette below, Plus Jakarta Sans and JetBrains Mono.
- Light and dark mode from one shared set of tokens, with a toggle in the top bar that is saved between visits and defaults to `prefers-color-scheme`.
- A landing page that is also the auth page: hero with an inline login, a pinned statement revealed letter by letter, a navy signup section, and a workspace step in place.
- Signup with 4 fields (`fullName`, `username`, `email`, `password` with a show/hide eye toggle), then an in-place Create / Join workspace step.
- One toast system (notistack, styled), replacing SweetAlert2 and every `alert()`.
- Chat shell: collapsible desktop sidebar, mobile drawer, user menu with Log out, loading skeletons, empty states, real member avatars and count, and an invite flow with toasts and a copyable invite code.

## Non-goals and anti-goals
- No migration away from MUI, and no rewrite of the M4 message components.
- No heavy effects in the message feed: scrolling must stay fast and GPU-light.
- No fake social proof (made-up partner logos) and no stock imagery.
- Not a public marketing site: no pricing or blog pages, and the nav has only in-page anchors.
- Existing E2E selectors (`data-testid=*`, `#workspace-switcher-button`, `input[name=email]`, etc.) must not break; only the signup test is rewritten, because its fields are intentionally removed.

## Constraints
- Create React App 5 can only use **Tailwind v3**. `corePlugins.preflight = false` so Tailwind's reset doesn't fight MUI's `CssBaseline`. Tailwind is used only by the landing page and the React Bits files.
- The landing page is lazy-loaded (`React.lazy`), so `motion` and the landing code stay out of the chat bundle.
- Fonts are bundled through `@fontsource` packages, so they don't depend on the network during a live demo.
- `prefers-reduced-motion`: the glow is drawn statically, the letter reveals show the final state, and the sparks are off.
- `npm test` and `npm run test:e2e` pass at the end of every stage.

## Approaches considered (stack)
1. **Hybrid: keep MUI and add Tailwind for the landing page (chosen by the user).** Keeps every M4 feature and selector, and adds only what the landing page and React Bits need.
2. Restyle MUI only. Safest, but rules out most React Bits components and makes the Halden landing page awkward to build.
3. Move to Tailwind and shadcn. The freshest look, but it rewrites every screen and its selectors: too risky for one milestone.

## Palette tokens (`src/theme/tokens.js`)
| Token | Light | Dark |
|---|---|---|
| bg / surface | `#FFFFFF` / `#F8FAFC` | `#070D19` / `#0E172A` |
| surfaceRaised | `#FFFFFF` with a shadow | `#15213A` |
| sidebar | `#0B1D3A` | `#070D19` |
| text / textMuted | `#0B1D3A` / `#51607A` | `#E6EDF7` / `#8A9BB8` |
| brand (glows, logo, large text) | `#5B7CF0` | `#7C96F5` |
| primary (buttons, links) | `#4A67E0` | `#7C96F5` |
| accent / accentSoft | `#38BDF8` / `#E0F2FE` | `#38BDF8` / `rgba(56,189,248,.12)` |
| border | `#E2E8F0` | `rgba(148,163,184,.14)` |
| success / danger | `#16A34A` / `#DC2626` | `#22C55E` / `#F87171` |
| Landing-only | bowl core `#8FD5F1`, rim `#D2DAFF`, button dot `#2FE0D0`, panel `#0B1D3A` | |

Checked contrast ratios:
- `#5B7CF0` on white is 3.76:1, so it is used only for large text and decoration.
- `#4A67E0` on white is 4.88:1.
- `#7C96F5` on `#0E172A` is 6.42:1.
- `#38BDF8` on white is 2.14:1, so it never carries text on white.

## Landing page (`/` when logged out; `/login` and `/signup` render the same page scrolled to their target)
Built from the Halden pattern, without its framework-free single-file structure.
1. **Hero (100vh).**
   - A fixed white pill nav: PeerSync logo, anchors (Features, How it works), the theme toggle, and a "Sign up" pill that smooth-scrolls to the signup section.
   - The bowl glow: a 96×60 canvas stretched to the viewport and redrawn with requestAnimationFrame, using Halden's signed-distance bowl, scroll table and idle drift. The loop pauses when the document is hidden or once the glow fills the screen.
   - The headline uses BlurText.
   - A ShinyText badge reads "✦ Live · Threads · DMs".
   - The inline login card keeps `input[name=email]` and `input[name=password]`.
   - Below the headline, the feature grid: 8 SpotlightCard tiles (Real-time messaging, Threads, Reactions, @Mentions, Direct messages, Presence, Typing indicators, Pinned & starred).
2. **Statement.**
   - A pinned section about 120vh long, with Halden's own scroll-driven letter reveal (a small `useLetterReveal` hook, not a library).
   - About 3 lines of copy about PeerSync.
   - The nav's "Get started" pill pops in at 40% revealed.
3. **Navy split (`#0B1D3A`, `id="signup"`).**
   - The left column holds the signup form (Full name, Username, Email, Password with an eye toggle).
   - On success the form cross-fades in place to the **WorkspaceStep**: a "Create a workspace" card (name) and a "Join with invite code" card. Either one lands in `/workspace`.
   - The right column holds a dark-mode PeerSync screenshot (`public/landing/app-dark.png`, captured from the seeded demo), which zooms from 1.08 to 1 as the panel arrives.

The signup API call creates the user without a workspace (the backend already allows this). The existing `/api/workspaces` (create) and `/api/workspaces/join` (join) endpoints handle the step.

## Chat shell
- **Theme:** `createAppTheme(mode)` built from the tokens; `ColorModeContext` provides `{ mode, toggle }`; the old `src/theme.js` is removed.
- **TopBar:**
  - Real avatars and a real count from the current channel's members (DMs show the other user).
  - The dead Headset and Info buttons are removed.
  - The theme toggle is added.
  - A user menu (avatar, then name, Profile placeholder disabled until M6, Log out).
- **Sidebar:** a collapse toggle (desktop, saved between visits); below the `md` breakpoint it becomes a temporary MUI `Drawer` opened from a hamburger in the TopBar. Skeleton rows show while workspaces and channels load.
- **Feed:** `MessageListSkeleton` while the first page loads; an `EmptyState` for a channel with no messages, no DMs yet, an empty thread and empty starred messages.
- **Invite:** `AddUserDialog` uses toasts and shows the workspace invite code with a copy button.
- **Micro-interactions (CSS):**
  - the Halden dot-to-arrow hover on primary buttons;
  - a pop when a reaction is added;
  - a pulse on the presence dot;
  - a smooth width transition when the sidebar collapses;
  - ClickSpark (JS-CSS) on the Send button only.
- **Toasts:** a `useToast()` wrapper around notistack with styled success, error and info variants; all 10 `alert`/`Swal` calls are moved to it; `sweetalert2` and `react-sweetalert2` are uninstalled.

## Backend: `fullName`
- `User` schema: `fullName` (required, trimmed) replaces `firstName`/`lastName`. Signup requires `fullName, username, email, password`.
- `auth.js`, `workspaceRoutes.js`, `utils/directMessages.js` and `utils/messages.js` now select and populate `fullName`.
- The frontend's `firstName`/`lastName` uses (`ChatWindow`, `TopBar`, `AuthContext`, `api.js`) move to `fullName`.
- `Backend/scripts/migrate-fullname.js`: one-off and idempotent. It sets `fullName = trim(first + ' ' + last)` where it is missing, then `$unset`s the old fields. It is run on the local dev database as part of M5.
- Test helpers (`tests/support/api.mjs`, `tests/api.test.mjs`) use `fullName`.

## Tests
- Rewrite the E2E signup test for the 4 fields followed by the workspace step (create and join).
- New E2E tests:
  - the theme toggle saves the mode across a reload;
  - the Log out menu returns to the landing page;
  - the mobile drawer opens the sidebar at a narrow viewport.
- New API test: signup rejects a request with no `fullName`.

## Left to the builder
- Final landing copy (headline, statement, feature-tile blurbs).
- The exact logo geometry, as long as it is a geometric "P" or linked-nodes mark in brand and accent colours and doesn't resemble Slack's grid.
- Skeleton row counts and the empty-state illustrations (inline SVG, palette colours).
