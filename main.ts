// Boost-X Daily, 26 December 2026 edition: hand-in checker (Node 22).
//
// The scored artefact is the set of X posts named in POSTS.json, each one a
// quote of a different @makefunai pool post, written in its own words with
// @makefunai, make.fun and the play code in the text. This program's only
// job is to refuse a malformed list early and then place an exact copy of
// POSTS.json in the output directory for the house to read.
//
//   mkdir -p out && MAKEFUN_BOT_DIR=. MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const sourceDir = process.env.MAKEFUN_BOT_DIR ?? '/bot';
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const HOSTS = new Set(['x.com', 'www.x.com', 'mobile.x.com', 'twitter.com', 'www.twitter.com', 'mobile.twitter.com']);

function reject(reason: string): never {
  console.error(`refusing POSTS.json: ${reason}`);
  process.exit(1);
}

const bytes = readFileSync(join(sourceDir, 'POSTS.json'));
let document_: unknown;
try {
  document_ = JSON.parse(bytes.toString('utf8'));
} catch {
  reject('the file is not valid JSON');
}

const list = (document_ as { posts?: unknown } | null)?.posts;
if (!Array.isArray(list) || list.length === 0 || list.length > 4) {
  reject('expected {"posts": [...]} holding between 1 and 4 post addresses');
}

const ids = new Set<string>();
const handles = new Set<string>();
for (const entry of list) {
  if (typeof entry !== 'string') reject('every address must be a string');
  let url: URL;
  try {
    url = new URL(entry);
  } catch {
    reject(`not a URL at all: ${entry}`);
  }
  if (url.protocol !== 'https:' || !HOSTS.has(url.hostname)) {
    reject(`not an https X address: ${entry}`);
  }
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts.length !== 3 || parts[1] !== 'status') {
    reject(`expected /<handle>/status/<id>, got: ${entry}`);
  }
  const [handle, , id] = parts;
  // The /i/web/status/<id> form hides which account posted, so the
  // one-account rule could not be checked from the list alone.
  if (handle === 'i') reject(`hand in the /<handle>/status/<id> form, not: ${entry}`);
  if (!/^[A-Za-z0-9_]{1,15}$/.test(handle)) reject(`bad handle in: ${entry}`);
  if (!/^\d{10,}$/.test(id) || /^0+$/.test(id)) reject(`placeholder or short post id in: ${entry}`);
  if (handle.toLowerCase() === 'makefunai') reject('our own posts can never be @makefunai posts');
  if (ids.has(id)) reject(`post ${id} is listed twice`);
  ids.add(id);
  handles.add(handle.toLowerCase());
}
if (handles.size !== 1) reject('the list mixes posts from more than one X account');

mkdirSync(outputDir, { recursive: true });
const target = join(outputDir, 'POSTS.json');
writeFileSync(target, bytes);
if (!readFileSync(target).equals(bytes)) reject('the output copy is not byte-identical');
console.log(`accepted ${list.length} post(s); POSTS.json copied unchanged to ${target}`);
