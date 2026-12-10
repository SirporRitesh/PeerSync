// scripts/check-db.js — verifies MONGO_URI from .env can connect. Run: npm run check:db
import mongoose from 'mongoose';
import env from '../config/env.js';

try {
  const conn = await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10000 });
  console.log(`✅ MongoDB reachable: ${conn.connection.host} / db "${conn.connection.name}"`);
  await mongoose.connection.close();
} catch (err) {
  console.error('❌ MongoDB connection error:', err.message);
  process.exit(1);
}
