# M5 UI/UX Overhaul & PeerSync Branding: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give PeerSync its own light and dark identity, a Halden-style landing and auth page, and a polished, responsive chat shell, without breaking M1–M4.

**Architecture:**
- MUI stays the component backbone, themed from one token file through `createAppTheme(mode)` and a `ColorModeContext`.
- Tailwind v3 (with preflight off) and a few React Bits components are used only by a lazy-loaded landing page.
- The backend replaces `firstName`/`lastName` with `fullName`, and a one-off migration converts existing users.

**Tech Stack:** React 18 (CRA 5), MUI 5, notistack 3, Tailwind CSS 3, `motion` (BlurText only), @fontsource, Express, Mongoose, node:test with Puppeteer E2E.

**Spec:** `docs/superpowers/specs/2026-12-11-m5-ui-overhaul-design.md`

## Global Constraints
- **No commits.** The user inspects the UI locally first. Every "checkpoint" step means: run the tests and leave the tree uncommitted.
- `npm test` and `npm run test:e2e` pass at the end of every task. Both need local MongoDB running.
- Tailwind v3 with `corePlugins: { preflight: false }`; Tailwind classes only inside `src/pages/landing/**` and `src/components/reactbits/**`.
- The landing page is loaded with `React.lazy`, so `motion` is not in the chat bundle.
- Fonts: `@fontsource-variable/plus-jakarta-sans` and `@fontsource-variable/jetbrains-mono`; Lato is removed everywhere.
- Palette values are exactly those in the spec's token table. `#5B7CF0` is never used for small text on white, and `#38BDF8` never carries text on white.
- `prefers-reduced-motion: reduce` turns off the glow animation, the letter reveals, BlurText and ClickSpark (final states are shown instead).
- Existing selectors stay: every `data-testid`, `#workspace-switcher-button`, `#workspace-menu`, the "Log out" item in the workspace menu, `[data-message-id]`, and the Composer textarea.
- Signup form fields live under `#signup` and have `autocomplete` set (`name`, `username`, `email`, `new-password`). The login form uses `autocomplete="current-password"`.

## Review Focus
1. **Two forms on one page.** Login and signup both have email and password inputs. The `Tab.login` helper must hit the hero login (the first in the DOM), and the signup test must scope to `#signup`. Pinned by the E2E tests in Task 8.
2. **Signup finished but the workspace step abandoned.** If the user reloads after creating their account, they are logged in with no workspace and must land on a usable Create/Join screen, not a blank shell. Pinned in Task 8.
3. **A logged-in user visits `/`, `/login` or `/signup`.** They are redirected to `/workspace`, and the landing page never flashes. Pinned in Task 7.
4. **Dark-mode reload flash.** A saved dark mode must apply on the first paint: the initial state is read from `localStorage` synchronously, and `index.html` sets the body background before React loads. Pinned in Task 2 (the theme E2E test checks the body background straight after reload).
5. **Migration edge cases.** A user who already has `fullName`, a user with an empty `lastName`, and running the script twice must all give a clean `fullName` with no "undefined" and no double spaces. Pinned in Task 1.

---

### Task 1: `fullName` across backend, frontend and tests, plus migration

**Files:**
- Modify: `Backend/models/User.js`
- Modify: `Backend/routes/auth.js`
- Modify: `Backend/routes/workspaceRoutes.js` (populate selects, line ~60)
- Modify: `Backend/utils/directMessages.js`
- Modify: `Backend/utils/messages.js`
- Create: `Backend/scripts/migrate-fullname.js`
- Create: `Backend/scripts/fullName.js` (pure helper)
- Modify (frontend): `ChatWindow.js`, `TopBar.js`, `contexts/AuthContext.js`, `services/api.js`, `pages/SignupPage.js` (a temporary single `fullName` field; the page is replaced in Task 8)
- Test: `tests/support/api.mjs`, `tests/api.test.mjs`, `tests/e2e.test.mjs` (signup test fills `input[name=fullName]`)

**Interfaces:**
- Produces: User documents `{ fullName, username, email, ... }`. Every populate select uses `'username fullName email _id'`. `POST /auth/signup` takes `{ fullName, username, email, password, workspaceName?, inviteCode? }`.
- Produces: `buildFullName(user: { fullName?, firstName?, lastName? }): string` in `Backend/scripts/fullName.js`.

- [ ] **Step 1: Write the failing tests.** In `tests/api.test.mjs`:
  - Change the `details` fixture to `{ fullName: 'a b', username, email, password: 'x' }`.
  - Add `await expectStatus(400, 'POST', '/auth/signup', null, { username: 'nofull', email: 'nofull@example.com', password: 'x' })` and assert that the message is `'Full name, username, email, and password are required.'`.
  - Add `test('migration: buildFullName', ...)`, importing `buildFullName` from `../Backend/scripts/fullName.js`, with these cases:
    - `{firstName:'Ann', lastName:'Lee'}` → `'Ann Lee'`
    - `{firstName:'Ann', lastName:''}` → `'Ann'`
    - `{fullName:'Kept Name', firstName:'X', lastName:'Y'}` → `'Kept Name'`
    - `{firstName:'  Ann ', lastName:' Lee  '}` → `'Ann Lee'`

  In `tests/support/api.mjs`, `signup()` sends `fullName: \`${name} Test\`` in place of the two fields.
- [ ] **Step 2: Run `npm test`.** Expect FAIL: the missing-`fullName` signup returns 201, and `buildFullName` doesn't exist.
- [ ] **Step 3: Implement.**
  - Schema: `fullName: { type: String, required: true, trim: true }`, with the two old fields removed.
  - The `signup` statics validate `[fullName, username, email, password]` and use the error message above.
  - Update every populate select and every frontend `firstName`/`lastName` reference.
  - `migrate-fullname.js`:
    - Connect using `MONGO_URI` from `Backend/.env`.
    - Use `User.collection` directly, because the schema no longer has the old fields.
    - For each document with `firstName` or `lastName` or no `fullName`: `$set: { fullName: buildFullName(doc) }, $unset: { firstName: '', lastName: '' }`.
    - Print `migrated N users`.
- [ ] **Step 4: Run `npm test` and `npm run test:e2e`.** Expect both to PASS.
- [ ] **Step 5: Run the migration on local dev MongoDB.** Run `node Backend/scripts/migrate-fullname.js` twice. Expect `migrated N users` the first time and `migrated 0 users` the second.

### Task 2: Tokens, light/dark theme, fonts and toggle

**Files:**
- Create: `frontend/src/theme/tokens.js`
- Create: `frontend/src/theme/createAppTheme.js`
- Create: `frontend/src/contexts/ColorModeContext.js`
- Delete: `frontend/src/theme.js`
- Modify: `frontend/src/index.js` (font imports), `frontend/src/App.js` (provider), `frontend/public/index.html` (inline script that sets `document.body.style.background` from `localStorage.colorMode`)
- Modify: `TopBar.js` (toggle `IconButton`, `data-testid="theme-toggle"`, `aria-label="Switch to dark mode"` / `"Switch to light mode"`)
- Modify: every component that reads `theme.palette.text.slack*` or uses hard-coded Slack hex values (find them with `grep -rn "slack\|#511281\|#3f0f5f\|#611f69\|Lato" frontend/src`)
- Test: `tests/e2e.test.mjs`

**Interfaces:**
- Produces:
  - `tokens = { light: {...}, dark: {...}, landing: {...} }`. Each mode has the keys `bg, surface, surfaceRaised, sidebar, sidebarText, sidebarTextMuted, sidebarActive, sidebarHover, text, textMuted, brand, primary, primaryHover, accent, accentSoft, border, success, danger, mentionBg`.
  - `createAppTheme(mode: 'light'|'dark'): Theme`. Sidebar tokens are exposed as `theme.palette.sidebar.{bg,text,textMuted,active,hover}`.
  - `useColorMode(): { mode, toggleColorMode }`. The mode is saved to `localStorage.colorMode` and defaults to `matchMedia('(prefers-color-scheme: dark)')`.
- Typography: `fontFamily: '"Plus Jakarta Sans Variable", system-ui, sans-serif'`. The `theme.typography.mono` key holds `'"JetBrains Mono Variable", ui-monospace, monospace'`; timestamps and code use it.

- [ ] **Step 1: Write the failing E2E test** `test('theme toggle persists across reload', ...)`:
  1. Sign in.
  2. Read `getComputedStyle(document.body).backgroundColor`.
  3. Click `[data-testid=theme-toggle]`.
  4. Assert that the body background is `rgb(7, 13, 25)` if the mode is now dark, or `rgb(255, 255, 255)` if light.
  5. Reload (`tab.reload()`) and assert the same value.
- [ ] **Step 2: Run `npm run test:e2e`.** Expect the new test to FAIL (no toggle).
- [ ] **Step 3: Implement the token file, theme factory, context, toggle and font imports.** Remove every Slack colour and Lato reference. The grep from the Files list must return nothing.
- [ ] **Step 4: Run both suites.** Expect PASS.

### Task 3: One toast system

**Files:**
- Create: `frontend/src/components/feedback/useToast.js`
- Create: `frontend/src/components/feedback/ToastProvider.js`
- Modify: `App.js`, `contexts/AuthContext.js`, `pages/LoginPage.js`, `hooks/useSidebarUI.js`, plus every other `alert(` or `Swal` site (10 in total; find them with `grep -rn "alert(\|Swal" frontend/src`)
- Modify: `frontend/package.json` (uninstall `sweetalert2` and `react-sweetalert2`)

**Interfaces:**
- Produces: `useToast(): { success(msg), error(msg), info(msg) }`. `ToastProvider` wraps notistack's `SnackbarProvider`:
  - position: bottom-right on desktop, top-center below `sm`;
  - `maxSnack: 3`, `autoHideDuration: 3500`;
  - styled variants from the theme tokens (`surfaceRaised` background, a 3px left border in `success`/`danger`/`primary`, a 10px radius).

- [ ] **Step 1: Implement and move every site over.** No test is added: the existing E2E tests auto-accept `dialog`s, so check them with the grep below instead.
- [ ] **Step 2: Verify.** `grep -rn "alert(\|Swal\|sweetalert" frontend/src frontend/package.json` returns nothing. Run both suites: PASS.

### Task 4: TopBar truth, user menu and invite flow

**Files:**
- Modify: `frontend/src/components/TopBar.js`
- Create: `frontend/src/components/UserMenu.js`
- Modify: `frontend/src/components/AddUserDialog.js`, `hooks/useSidebarUI.js`
- Test: `tests/e2e.test.mjs`

**Interfaces:**
- Consumes: `useToast` (Task 3); the channel and workspace members already in `ChatContext` (the members section's data source).
- Produces:
  - `UserMenu`: the trigger is `[data-testid=user-menu-button]`; the items are the user's full name and @username (disabled header), "Profile" (disabled, "Soon"), and "Log out".
  - In the TopBar, `[data-testid=member-count]` shows the real member count of the current channel; in a DM it shows the other user and no count.

- [ ] **Step 1: Write the failing E2E tests.**
  - `test('top bar shows the real member count', ...)`: a team of ann and joe in `#general`; assert that the `[data-testid=member-count]` text is `'2'`.
  - `test('user menu logs out to the landing page', ...)`: click `[data-testid=user-menu-button]`, click "Log out", then wait for `input[type=password]`.
- [ ] **Step 2: Run them.** Expect FAIL.
- [ ] **Step 3: Implement.**
  - Remove the dummy `participants`, the hard-coded `17`, `HeadsetIcon` and `InfoOutlinedIcon`.
  - Keep the "Log out" item in the workspace menu.
  - `AddUserDialog` shows `selectedWorkspace.inviteCode` in a read-only mono field with a copy `IconButton` (`navigator.clipboard.writeText`, then `toast.success('Invite code copied')`), and uses toasts for add success and failure.
- [ ] **Step 4: Run both suites.** Expect PASS.

### Task 5: Collapsible sidebar and mobile drawer

**Files:**
- Create: `frontend/src/components/layout/AppShell.js` (replaces `MainAppLayout` in `App.js`)
- Modify: `frontend/src/components/Sidebar.js`, `TopBar.js` (hamburger below `md`)
- Test: `tests/e2e.test.mjs`, `tests/support/browser.mjs` (only if a viewport helper is needed)

**Interfaces:**
- Produces:
  - `AppShell` renders a permanent sidebar on `md` and up: 264px wide, or 72px when collapsed (icons and unread dots only). The collapsed state is saved to `localStorage.sidebarCollapsed`. The toggle is `[data-testid=sidebar-toggle]`.
  - Below `md`, the sidebar is a temporary MUI `Drawer` opened by `[data-testid=mobile-menu-button]`. It closes when the user picks a conversation.
  - The width animates over `200ms cubic-bezier(.22,.7,.2,1)`.
- The existing `data-testid=members`, `direct-messages` and channel rows must render inside both variants.

- [ ] **Step 1: Write the failing E2E test** `test('mobile drawer opens the sidebar', ...)`:
  1. `page.setViewport({ width: 390, height: 844 })`.
  2. Assert that `[data-testid=members]` is not visible.
  3. Click `[data-testid=mobile-menu-button]`.
  4. Assert that it is visible.
  5. Click the `general` channel row and assert that the drawer closes.
- [ ] **Step 2: Run it.** Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run both suites.** Expect PASS. All existing tests run at the default desktop viewport.

### Task 6: Skeletons and empty states

**Files:**
- Create: `frontend/src/components/feedback/EmptyState.js`
- Create: `frontend/src/components/feedback/MessageListSkeleton.js`
- Create: `frontend/src/components/feedback/SidebarSkeleton.js`
- Modify: `ChatWindow.js`, `messages/ThreadPanel.js`, `StarredMessagesPanel.js`, `Sidebar.js`, `NoWorkspace.js` (restyle to match)

**Interfaces:**
- Produces:
  - `<EmptyState icon title body action? data-testid="empty-state" />`, with an inline SVG illustration in `brand`/`accentSoft`.
  - `<MessageListSkeleton rows={6} />` and `<SidebarSkeleton />` (MUI `Skeleton`, wave).
- Copy:
  - Empty channel: "This is the very beginning of #{name}", body "Say hi — messages show up here instantly."
  - Empty DM: "Start a conversation with {fullName}"
  - Empty thread: "No replies yet"
  - No starred messages: "Star messages to find them here"

- [ ] **Step 1: Write the failing E2E test** `test('a new channel shows its empty state', ...)`: create a channel through the API, open it, and assert that the `[data-testid=empty-state]` text includes `'very beginning of #'`.
- [ ] **Step 2: Run it.** Expect FAIL.
- [ ] **Step 3: Implement.** The skeleton shows only while the first page of a conversation is loading; it never shows during upward history paging.
- [ ] **Step 4: Run both suites.** Expect PASS.

### Task 7: Tailwind, React Bits, logo and landing hero (login)

**Files:**
- Create: `frontend/tailwind.config.js` (`content: ['./src/pages/landing/**/*.js', './src/components/reactbits/**/*.{js,jsx}']`, `corePlugins.preflight: false`, colours from `tokens.landing` and `tokens.light`)
- Create: `frontend/src/pages/landing/landing.css` (the `@tailwind` directives and the `.ps-btn` dot-to-arrow button)
- Create: `frontend/src/components/brand/PeerSyncLogo.js`
- Create: `frontend/src/components/reactbits/BlurText.jsx`, `SpotlightCard.jsx`, `ShinyText.jsx`, `ClickSpark.jsx` (installed with `npx shadcn@latest add @react-bits/<Name>-JS-TW`, or `ClickSpark-JS-CSS`, then moved here; fix any Tailwind v4-only class syntax to v3)
- Create: `frontend/src/pages/landing/LandingPage.js`, `BowlGlow.js`, `PillNav.js`, `HeroLogin.js`, `FeatureGrid.js`, `Statement.js`, `useLetterReveal.js`
- Modify: `frontend/src/App.js` routes; `frontend/components.json` aliases (`components: "src/components"`, `utils: "src/lib/utils"`)
- Test: `tests/e2e.test.mjs`

**Interfaces:**
- Produces:
  - `<PeerSyncLogo size={22} withWordmark variant="color"|"mono" />`.
  - `<LandingPage scrollTo="login"|"signup" />`. The routes are:
    - `/`, `/login` → `scrollTo="login"`;
    - `/signup` → `scrollTo="signup"`;
    - all three redirect to `/workspace` when authenticated.
  - `useLetterReveal(ref, { mode: 'time'|'scroll', spread, final, accent, ghost, progress? })`: splits the text into per-character spans and paints the Halden table below.
- `BowlGlow`:
  - draws the Halden 96×60 canvas;
  - uses the spec's scroll table and drift;
  - colours: core `#8FD5F1`, rim `#D2DAFF`, outside `#FFFFFF`;
  - stops the `requestAnimationFrame` loop on `visibilitychange` (hidden) and when `scrollY/innerHeight > 1.8`;
  - draws one static frame under reduced motion.
- The letter-reveal states (from the spec): t 0 → .35 opacity 0 → 1, blur 8 → 1.5px; .35 → .70 colour ghost → accent, blur → 0; .70 → 1 colour accent → final.
- Hero copy:
  - Headline "Your team, in sync. / In real time." with "sync" in `#5B7CF0`, using BlurText.
  - ShinyText badge "✦ Live · Threads · DMs".
- Statement copy: "Messages land the instant they're sent. / Threads keep side-talk tidy, reactions say it faster, / and presence shows who's around — all in one calm place." The pinned section is 120vh tall.
- `HeroLogin` uses `input[name=email]` and `input[name=password]`, and a submit button that reads "Log in".

- [ ] **Step 1: Write the failing E2E tests.**
  - `test('landing redirects signed-in users', ...)`: a signed-in tab opens `/`, `/login` and `/signup`; each lands on the workspace (wait for `#workspace-switcher-button`).
  - `test('landing shows the hero login', ...)`: a fresh profile opens `/`, and `[data-testid=landing-hero] input[name=email]` exists.
- [ ] **Step 2: Run them.** Expect FAIL.
- [ ] **Step 3: Implement.** Delete `pages/LoginPage.js`. `SignupPage.js` stays wired to `/signup` until Task 8 (the route can point at it for now).
- [ ] **Step 4: Run both suites.** Expect PASS: `Tab.open(profile)` defaults to `/login`, and the hero login must satisfy `Tab.login`.

### Task 8: Navy signup section and in-place workspace step

**Files:**
- Create: `frontend/src/pages/landing/SignupSection.js`, `WorkspaceStep.js`, `PasswordField.js`
- Delete: `frontend/src/pages/SignupPage.js`
- Modify: `frontend/src/contexts/AuthContext.js` (`signupUser({ fullName, username, email, password })` with no workspace fields), `services/api.js` (drop the `signupAction` payload branching)
- Modify: `App.js` (a logged-in user with zero workspaces sees the restyled `NoWorkspace` with the same `WorkspaceStep` cards)
- Test: `tests/e2e.test.mjs` (rewrite `signing up lands in the new or joined workspace`)

**Interfaces:**
- Consumes: `api.createWorkspace(name)` and `api.joinWorkspace(inviteCode)` (existing); `PeerSyncLogo`; `useToast`.
- Produces:
  - `<WorkspaceStep onDone={(workspaceId) => void} />`. Inputs: `input[name=workspaceName]` and `input[name=inviteCode]`. Buttons: "Create workspace" and "Join workspace".
  - `<PasswordField name autoComplete />`, with an eye `IconButton` that has `aria-label="Show password"` / `"Hide password"`.
- The section is `<section id="signup">` with a `#0B1D3A` background:
  - The left column holds the form (`input[name=fullName|username|email|password]`) and a "Create account" button.
  - The right column holds `public/landing/app-dark.png`, scaling 1.08 → 1.
  - After a successful signup, the form fades out and `WorkspaceStep` fades in, both over 300ms.
  - The pill nav's "Sign up" link calls `document.getElementById('signup').scrollIntoView({ behavior: 'smooth' })`.

- [ ] **Step 1: Rewrite the E2E test.** For both `create` (`'Cat HQ'`) and `join` (`owner.workspace.inviteCode` → `'Alpha'`):
  1. Open `/signup`.
  2. Fill `#signup input[name=fullName]`, `#signup input[name=username]`, `#signup input[name=email]` and `#signup input[name=password]`, then press Enter.
  3. Wait for `input[name=workspaceName]`, then fill the matching field and click the matching button.
  4. Assert `tab.workspace() === expected` and `tab.title() === '# general'`.

  Add `test('reloading during the workspace step still offers create or join', ...)`: sign up, reload, and assert that `input[name=workspaceName]` is present (Review Focus #2).
- [ ] **Step 2: Run them.** Expect FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run both suites.** Expect PASS.

### Task 9: Chat micro-interactions and ClickSpark

**Files:**
- Modify: `messages/Composer.js` (wrap the send button in `ClickSpark`, colour `#38BDF8`, disabled under reduced motion)
- Modify: `messages/ReactionPill.js` (or whichever file holds the M4 reaction pills): a pop keyframe, scale 1 → 1.18 → 1 over 220ms, only when a reaction is added
- Modify: `PresenceDot.js` (a soft 2s pulse ring when online)
- Modify: `createAppTheme.js` component overrides (the contained primary `Button` gets the dot-to-arrow hover)

- [ ] **Step 1: Implement.** All motion is transform and opacity only; nothing animates inside the message rows except the reaction pill.
- [ ] **Step 2: Run both suites and `npm run build`.** Expect PASS. Note any increase in the main-chunk size and check that `motion` appears only in the lazy landing chunk.

### Task 10: Screenshot, visual check and final verification

**Files:**
- Create: `frontend/public/landing/app-dark.png` (1400px wide, dark mode, seeded demo workspace with a thread open)

- [ ] **Step 1: Capture the screenshot.** Run the app against the seeded dev DB and capture the dark-mode `/workspace` with Playwright into `frontend/public/landing/app-dark.png`.
- [ ] **Step 2: Review in the browser at 1440px and 390px wide, in light and dark mode.**
  - Landing scroll: glow, statement, signup, workspace step.
  - Chat: sidebar collapse, drawer, toasts, empty states, invite copy.
  - The page has no horizontal scroll at 390px.
  - The console shows no React warnings introduced by M5.
- [ ] **Step 3: Final run.** `npm test`, `npm run test:e2e` and `npm run build` all PASS.
- [ ] **Step 4: Stop.** Report to the user with screenshots. Do not commit.
