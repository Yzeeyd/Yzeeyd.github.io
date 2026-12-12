#!/usr/bin/env node
/**
 * Build guard: everything in a VITE_* variable is compiled into the public
 * JavaScript bundle. This script fails the build if a secret Supabase key
 * (service-role JWT or sb_secret_ key) or any obviously secret-looking
 * variable is exposed through a VITE_ variable.
 */
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const mode = process.env.MODE || process.env.NODE_ENV || 'production';

function parseDotenv(file) {
  if (!existsSync(file)) return {};
  const out = {};
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
    if (!m) continue;
    let v = m[2];
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    out[m[1]] = v;
  }
  return out;
}

const files = ['.env', '.env.local', `.env.${mode}`, `.env.${mode}.local`];
const vars = { ...Object.fromEntries(files.flatMap((f) => Object.entries(parseDotenv(join(root, f))))), ...process.env };

function jwtRole(value) {
  const parts = value.split('.');
  if (parts.length !== 3) return null;
  try {
    return JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')).role ?? null;
  } catch {
    return null;
  }
}

const problems = [];
for (const [name, raw] of Object.entries(vars)) {
  if (!name.startsWith('VITE_') || typeof raw !== 'string') continue;
  const value = raw.trim();
  if (/SERVICE_ROLE|SECRET|PRIVATE_KEY|PASSWORD|DB_URL|DATABASE_URL/i.test(name)) {
    problems.push(`${name}: secret-looking variable names must never use the VITE_ prefix`);
  }
  if (value.startsWith('sb_secret_')) problems.push(`${name}: contains a Supabase secret key`);
  const role = jwtRole(value);
  if (role && role !== 'anon') problems.push(`${name}: contains a JWT with role "${role}" (only the anon/publishable key is allowed)`);
  if (/^postgres(ql)?:\/\//i.test(value)) problems.push(`${name}: contains a database connection string`);
}

if (problems.length) {
  console.error('\n[check-env-safety] Refusing to build — secrets would be shipped to the browser:\n');
  for (const p of problems) console.error(`  ✗ ${p}`);
  console.error('\nKeep service-role / secret keys in server-side or CI-only variables without the VITE_ prefix.\n');
  process.exit(1);
}
console.log('[check-env-safety] ok — no secrets in VITE_ variables');
