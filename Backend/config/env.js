// config/env.js — loads .env and fails fast when required variables are missing.
import 'dotenv/config';
import { fileURLToPath } from 'node:url';

const REQUIRED = ['MONGO_URI', 'JWT_SECRET'];
const missing = REQUIRED.filter((key) => !process.env[key]);

if (missing.length) {
  console.error(
    `❌ Missing required environment variable(s): ${missing.join(', ')}.\n` +
      '   Copy Backend/.env.example to Backend/.env and fill in the values.'
  );
  process.exit(1);
}

const env = {
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI,
  jwtSecret: process.env.JWT_SECRET,
  uploadDir: process.env.UPLOAD_DIR || fileURLToPath(new URL('../uploads', import.meta.url)),
  // The built web app, served by this server when it exists (single-service hosting).
  webDir: process.env.WEB_BUILD_DIR || fileURLToPath(new URL('../../frontend/build', import.meta.url)),
  // Adds the demo workspace at startup (see utils/demo.js).
  seedDemo: process.env.SEED_DEMO === 'true',
  // Comma-separated list of allowed frontend origins. Render sets RENDER_EXTERNAL_URL itself.
  clientOrigins: (process.env.CLIENT_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean),
};

export default env;
