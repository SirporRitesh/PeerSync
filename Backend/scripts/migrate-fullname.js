// One-off: give legacy users a fullName and drop firstName/lastName.
// Safe to run more than once. Usage: node Backend/scripts/migrate-fullname.js
import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';
import { buildFullName } from './fullName.js';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });

const run = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const users = mongoose.connection.collection('users');
  const legacy = await users
    .find({ $or: [{ firstName: { $exists: true } }, { lastName: { $exists: true } }, { fullName: { $exists: false } }] })
    .toArray();
  for (const user of legacy) {
    const fullName = buildFullName(user) || user.username;
    await users.updateOne({ _id: user._id }, { $set: { fullName }, $unset: { firstName: '', lastName: '' } });
  }
  console.log(`migrated ${legacy.length} users`);
  await mongoose.disconnect();
};

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
