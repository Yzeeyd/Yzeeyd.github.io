#!/usr/bin/env node
/**
 * Creates (or promotes) the single administrator account.
 *
 * Public sign-up is disabled, so the admin is created with the Supabase
 * service-role/secret key, which must NEVER be put in a VITE_ variable or
 * committed. Run locally or from a trusted machine:
 *
 *   SUPABASE_URL=https://xyz.supabase.co \
 *   SUPABASE_SECRET_KEY=sb_secret_... \
 *   ADMIN_EMAIL=you@example.com \
 *   node scripts/create-admin.mjs
 *
 * The password is read from ADMIN_PASSWORD or prompted for (hidden input).
 * Without a password an existing user is only promoted.
 */
import { createClient } from '@supabase/supabase-js';
import { createInterface } from 'node:readline';

const url = process.env.SUPABASE_URL ?? process.env.VITE_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = (process.env.ADMIN_EMAIL ?? process.argv[2] ?? '').trim().toLowerCase();

if (!url || !key || !email) {
  console.error('Usage: SUPABASE_URL=… SUPABASE_SECRET_KEY=… ADMIN_EMAIL=… node scripts/create-admin.mjs');
  process.exit(1);
}

async function promptHidden(question) {
  if (!process.stdin.isTTY) return '';
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  rl._writeToOutput = (s) => {
    if (s.includes(question)) rl.output.write(s);
  };
  const answer = await new Promise((resolve) => rl.question(question, resolve));
  rl.close();
  process.stdout.write('\n');
  return answer;
}

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

async function findUser(target) {
  for (let page = 1; page < 50; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email?.toLowerCase() === target);
    if (hit) return hit;
    if (data.users.length < 200) return null;
  }
  return null;
}

let user = await findUser(email);
const password = process.env.ADMIN_PASSWORD ?? (user ? '' : await promptHidden('New admin password (min 12 chars, upper, lower, digit): '));

if (!user) {
  if (password.length < 12) {
    console.error('A password of at least 12 characters is required to create the admin user.');
    process.exit(1);
  }
  const { data, error } = await supabase.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) {
    console.error(`Could not create user: ${error.message}`);
    process.exit(1);
  }
  user = data.user;
  console.log(`Created auth user ${user.id}`);
} else if (password) {
  const { error } = await supabase.auth.admin.updateUserById(user.id, { password });
  if (error) {
    console.error(`Could not update password: ${error.message}`);
    process.exit(1);
  }
  console.log('Updated password for existing user');
}

const { error: insertError } = await supabase.from('admin_users').upsert({ user_id: user.id }, { onConflict: 'user_id' });
if (insertError) {
  console.error(`Could not add to admin_users: ${insertError.message}`);
  process.exit(1);
}
console.log(`✓ ${email} is the site administrator.`);
