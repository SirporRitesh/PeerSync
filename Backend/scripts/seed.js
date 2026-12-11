// scripts/seed.js — `npm run seed`: adds the demo workspace to the database in MONGO_URI.
// Only inserts what is missing; it never edits or removes existing data.
import env from '../config/env.js'; // must stay first
import mongoose from 'mongoose';
import connectDB from '../config/db.js';
import { DEMO_PASSWORD, DEMO_WORKSPACE, restoreDemoFiles, seedDemo } from '../utils/demo.js';

await connectDB();
try {
  await seedDemo();
  await restoreDemoFiles();
  console.log(`✅ "${DEMO_WORKSPACE}" is ready. Sample files are in ${env.uploadDir}`);
  console.log(`   Sign in as alex@, sam@ or priya@peersync.demo with password "${DEMO_PASSWORD}"`);
} catch (error) {
  console.error('❌ Seeding failed:', error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
