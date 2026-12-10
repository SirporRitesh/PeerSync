# PeerSync

Real-time team chat: workspaces, channels, direct messages, pinned and starred messages.

**Stack:** React 18 + MUI (frontend) · Node.js, Express, Socket.IO (backend) · MongoDB Atlas (Mongoose)

## Local setup

Requires Node.js 18+ and a MongoDB Atlas cluster (or any MongoDB URI).

```bash
npm install                              # installs root, Backend and frontend (npm workspaces)
cp Backend/.env.example Backend/.env     # then fill in MONGO_URI and JWT_SECRET
npm run check:db                         # optional: confirms MongoDB is reachable
npm run dev                              # API on :5000, web app on :3000
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Backend (nodemon) + frontend dev server together |
| `npm run dev:api` / `npm run dev:web` | Run one side only |
| `npm run check:db` | Test the MongoDB connection from `Backend/.env` |
| `npm run build` | Production build of the frontend |
| `npm start` | Start the backend with plain `node` |
| `npm test` | API and Socket.IO tests (about 10 seconds) |
| `npm run test:e2e` | Browser tests with several users and tabs (about 90 seconds) |

The tests start their own servers on ports 5099 and 3099. They need a local MongoDB and only use the `peersync_test` database, which they erase; set `TEST_MONGO_URI` to use another server. The browser tests use your installed Chrome (`CHROME_PATH` if it isn't found).

Optional frontend overrides live in `frontend/.env` (see `frontend/.env.example`).

> Atlas free-tier clusters auto-pause after inactivity. If the API exits with a MongoDB connection error, resume the cluster and check that your IP is in **Network Access**.
