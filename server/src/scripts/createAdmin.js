/**
 * Create or promote an administrator.
 *
 *   node src/scripts/createAdmin.js --email you@dayedes.com --password 'S3cret!' \
 *        --first Aditi --last Rao --role superadmin
 *
 * With no flags it falls back to SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD.
 */
import readline from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import env from '../config/env.js';
import logger from '../config/logger.js';
import { connectDb, disconnectDb } from '../config/db.js';
import User from '../models/User.js';
import { PERMISSION_KEYS, ROLES, USER_STATUS, ELEVATED_ROLES } from '../config/constants.js';

function arg(name, fallback) {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return fallback;
  return process.argv[index + 1] ?? fallback;
}

async function main() {
  const email = String(arg('email', env.SEED_ADMIN_EMAIL)).toLowerCase();
  let password = arg('password', env.SEED_ADMIN_PASSWORD);
  const firstName = arg('first', 'Dayedes');
  const lastName = arg('last', 'Admin');
  const role = arg('role', ROLES.ADMIN);

  if (!ELEVATED_ROLES.includes(role)) {
    throw new Error(`--role must be one of: ${ELEVATED_ROLES.join(', ')}`);
  }

  if (!password && stdin.isTTY) {
    const rl = readline.createInterface({ input: stdin, output: stdout });
    password = await rl.question('Password: ');
    rl.close();
  }
  if (!password || password.length < 8) throw new Error('A password of at least 8 characters is required');

  await connectDb();

  let user = await User.findOne({ email });
  const isNew = !user;
  if (!user) user = new User({ email, firstName, lastName });
  user.firstName = firstName;
  user.lastName = lastName;
  user.role = role;
  user.status = USER_STATUS.APPROVED;
  user.approvedAt = user.approvedAt || new Date();
  user.permissions = PERMISSION_KEYS;
  await user.setPassword(password);
  await user.save();

  logger.info(`${isNew ? 'created' : 'updated'} ${role}`, { email });
  console.log(`\n${isNew ? 'Created' : 'Updated'} ${role}: ${email}\n`);

  await disconnectDb();
  process.exit(0);
}

main().catch(async (error) => {
  logger.error('createAdmin failed', { message: error.message });
  await disconnectDb().catch(() => {});
  process.exit(1);
});
