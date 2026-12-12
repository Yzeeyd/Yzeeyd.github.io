#!/usr/bin/env node
/**
 * Defence in depth: after `vite build`, scan every emitted file for anything
 * that looks like a server-side credential. The browser bundle may contain the
 * Supabase URL and the *publishable* (or anon) key, nothing else.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = process.argv[2] ?? new URL('../dist/', import.meta.url).pathname;
const findings = [];

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.(html|js|mjs|css|json|txt|xml|map)$/.test(name)) scan(path);
  }
}

function jwtRole(token) {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'));
    return typeof payload.role === 'string' ? payload.role : null;
  } catch {
    return null;
  }
}

function scan(path) {
  const text = readFileSync(path, 'utf8');
  const file = relative(root, path);
  if (/sb_secret_[A-Za-z0-9_-]{10,}/.test(text)) findings.push(`${file}: Supabase secret key (sb_secret_…)`);
  if (/postgres(ql)?:\/\/[^\s"'`]+:[^\s"'`]+@/.test(text)) findings.push(`${file}: database connection string with password`);
  for (const m of text.matchAll(/eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g)) {
    const role = jwtRole(m[0]);
    if (role && role !== 'anon') findings.push(`${file}: JWT with role "${role}"`);
  }
  if (/SUPABASE_SERVICE_ROLE_KEY|SUPABASE_SECRET_KEY/.test(text)) findings.push(`${file}: reference to a server-only env var name`);
}

walk(root);
if (findings.length) {
  console.error('✖ Possible secrets in the build output:\n  ' + findings.join('\n  '));
  process.exit(1);
}
console.log('✓ dist/ contains no server-side credentials');
