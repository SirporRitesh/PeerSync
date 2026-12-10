// config/db.js
import mongoose from 'mongoose';
import env from './env.js';

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(env.mongoUri, { serverSelectionTimeoutMS: 10000 });
    console.log(`✅ MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    console.error('❌ MongoDB connection failed:', error.message);
    console.error(
      '   Check that the Atlas cluster is not paused, your IP is in Network Access, and MONGO_URI is correct.'
    );
    process.exit(1);
  }
};

export default connectDB;
