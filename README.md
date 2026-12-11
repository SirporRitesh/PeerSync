# PeerSync

Real-time team chat: workspaces, channels, direct messages, threads, reactions, mentions, search and file sharing.

**Live demo: <https://peersync-sfs4.onrender.com>** (free hosting, so the first load can take up to a minute)

![PeerSync showing an #engineering channel with an image, a thread and a file attachment](docs/screenshot.png)

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | React 18, MUI, React Router, Socket.IO client |
| Backend | Node.js, Express, Socket.IO, Multer, JWT, bcrypt |
| Database | MongoDB (Mongoose), Atlas in production |
| Tests | `node:test` for the API and sockets, Puppeteer with Chrome for the browser |
| Delivery | GitHub Actions, Render |

## Architecture

```mermaid
flowchart LR
  B[React app] -- "REST /api (JWT)" --> E[Express]
  B <-- "Socket.IO (JWT)" --> S[Socket.IO rooms]
  E --> M[(MongoDB)]
  E -- "emits after saving" --> S
  E --> U[(uploads on local disk)]
```

- **Writes go over REST, updates come back over sockets.** A route checks access, saves, then emits to the room, so there is one place where each rule is enforced.
- **Rooms per channel and per user.** Channel rooms carry messages, typing and pins; user rooms carry unread counts and mentions to every open tab. Membership is checked on join.
- **Direct messages** are two-person channels, so they reuse the whole message pipeline.
- **Unread counts** are derived from each user's last-read time instead of stored counters, so they can't drift.
- **One service in production.** Express serves the built React app, the API, the sockets and the uploads from a single origin.

```
Backend/    routes/ · models/ · socket/ · utils/ · scripts/ · fixtures/
frontend/   src/components · contexts · hooks · pages
tests/      api.test.mjs · e2e.test.mjs
```

## Local setup

Requires Node.js 18+ and a MongoDB URI (Atlas or local).

```bash
npm install                              # installs root, Backend and frontend (npm workspaces)
cp Backend/.env.example Backend/.env     # then fill in MONGO_URI and JWT_SECRET
npm run check:db                         # optional: confirms MongoDB is reachable
npm run seed                             # optional: adds the demo workspace
npm run dev                              # API on :5000, web app on :3000
```

Optional frontend overrides live in `frontend/.env` (see `frontend/.env.example`).

> Atlas free-tier clusters auto-pause after inactivity. If the API exits with a MongoDB connection error, resume the cluster and check that your IP is in **Network Access**.

| Script | What it does |
| --- | --- |
| `npm run dev` | Backend (nodemon) + frontend dev server together |
| `npm run dev:api` / `npm run dev:web` | Run one side only |
| `npm run seed` | Add the demo workspace to the database in `Backend/.env` |
| `npm run check:db` | Test the MongoDB connection |
| `npm run build` | Production build of the frontend |
| `npm start` | Start the backend, which also serves `frontend/build` if it exists |
| `npm test` | API and Socket.IO tests |
| `npm run test:e2e` | Browser tests with several users and tabs |

## Demo accounts

Created by `npm run seed`, or at startup when `SEED_DEMO=true`. Seeding only adds what is missing.

| Email | Password | Role in "PeerSync Demo" |
| --- | --- | --- |
| `alex@peersync.demo` | `peersync-demo` | Admin |
| `sam@peersync.demo` | `peersync-demo` | Member |
| `priya@peersync.demo` | `peersync-demo` | Member |

These passwords are public. Use them only for demo data, and leave `SEED_DEMO` unset anywhere else.

## Live demo walkthrough

About five minutes, with two windows side by side (one normal, one private): Alex on the left, Sam on the right.

1. **Sign in.** Show the landing page, then sign in to both accounts.
2. **Live messaging.** Type in Sam's window and point out the typing indicator, presence dots and instant delivery.
3. **Unread and mentions.** From `#general`, have Sam post `@alex` in `#design`. Alex gets an unread badge and a bell notification that jumps to the message.
4. **Rich messages.** Reply in a thread, add a reaction, then edit and delete a message.
5. **Search.** Press `Ctrl+K` (`⌘K` on macOS) and open a result.
6. **Files.** In `#engineering`, open the sample image, then drag a file onto the message box.
7. **Direct message and profile.** Open the DM with Sam, change your avatar and watch it update in the other window.
8. **Polish.** Toggle dark mode and narrow the window to show the mobile drawer.

Sessions last one hour, so sign in shortly before presenting.

## Tests and CI

Both suites start their own servers on ports 5099 and 3099. They need a local MongoDB and only use the `peersync_test` database, which they erase; set `TEST_MONGO_URI` to use another server. The browser tests use your installed Chrome (`CHROME_PATH` if it isn't found).

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs both suites and the production build on every push and pull request to `main`.

## Deploying to Render

1. Create a free MongoDB Atlas cluster. Under **Network Access**, allow `0.0.0.0/0`, because Render's free tier has no fixed IP address.
2. In Render, choose **New > Blueprint** and pick this repository. [`render.yaml`](render.yaml) defines one free web service.
3. When asked, paste your Atlas connection string (with the database name) as `MONGO_URI`.
4. Open the service URL. `/api/health` should answer `{"status":"ok"}`, and the demo accounts work immediately.

`JWT_SECRET` is generated by Render. CORS allows the service's own URL; set `CLIENT_URL` only if the frontend is hosted somewhere else (then build it with `REACT_APP_API_URL`).

**Free-tier behaviour:**

- The service sleeps after about 15 minutes without traffic and takes up to a minute to wake. Open it before a demo.
- The disk is wiped on every restart. The demo's sample files are restored at startup, but **files and avatars uploaded by users are lost**. Persistent uploads would need a paid disk or object storage.
