#!/usr/bin/env tsx
/**
 * Saves the permanent public copy of the registry (docs/permanent-copy.md).
 *
 *   npx tsx scripts/permanent-copy.ts build <out-dir> [--previous <dir>]
 *       Fetch the public list, every record and one photograph per artwork
 *       from the live site, check each record against its own hash, and write
 *       the copy to an empty or new folder. With --previous, refuse to go on
 *       if a piece in the last copy has gone missing.
 *
 *   npx tsx scripts/permanent-copy.ts send <dir>
 *       Upload the folder to the Internet Archive. Needs IA_ACCESS_KEY and
 *       IA_SECRET_KEY, from https://archive.org/account/s3.php.
 *
 * Only public endpoints are read. No registry secret is used or needed.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { FULL_ARCHIVE } from '../data/mockData';
import { img } from '../utils/media';
import {
  assertList, assertNothingLost, buildPermanentCopy, type PermanentCopyList,
} from './permanent-copy-files';

const ORIGIN = process.env.REGISTRY_ORIGIN ?? 'https://adrianrasmussen.com';
const ARCHIVE_ITEM = process.env.IA_ITEM ?? 'adrian-rasmussen-artwork-registry';
const ATTEMPTS = 4;

const pause = (ms: number) => new Promise((resolve) => { setTimeout(resolve, ms); });

/** Fetch with a few patient retries for a busy or briefly absent server. */
async function request(url: string, init: RequestInit = {}): Promise<Response> {
  for (let attempt = 1; ; attempt += 1) {
    let failure: string;
    try {
      const response = await fetch(url, { ...init, signal: AbortSignal.timeout(60_000) });
      if (response.ok || (init.redirect === 'manual' && response.status === 307)) return response;
      failure = `HTTP ${response.status}`;
      if (response.status < 500 && response.status !== 429) throw new Error(`${url}: ${failure}`);
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
      if (failure.startsWith(url)) throw error;
    }
    if (attempt === ATTEMPTS) throw new Error(`${url}: ${failure}`);
    await pause(2_000 * 2 ** attempt);
  }
}

async function build(out: string, previous: string | null): Promise<void> {
  if (existsSync(out) && readdirSync(out).length > 0) throw new Error(`${out} is not empty.`);

  const list = await (await request(`${ORIGIN}/api/records`)).json() as PermanentCopyList;
  assertList(list);
  const lastList = previous ? join(previous, 'registry.json') : null;
  if (lastList && existsSync(lastList)) {
    const last = JSON.parse(readFileSync(lastList, 'utf8')) as PermanentCopyList;
    assertNothingLost(last.pieces.map((piece) => piece.publicCode), list);
  }

  const covers = new Map(FULL_ARCHIVE.map((artwork) => [artwork.id, artwork.coverImage]));
  const records = new Map<string, string>();
  const images = new Map<string, Uint8Array>();
  for (const piece of list.pieces) {
    records.set(piece.publicCode, await (await request(`${ORIGIN}/api/records/${piece.publicCode}`)).text());
    const cover = covers.get(piece.artworkId);
    if (cover && !images.has(piece.artworkId)) {
      const response = await request(`${ORIGIN}${img(cover, { w: 1600, format: 'jpg' })}`);
      images.set(piece.artworkId, new Uint8Array(await response.arrayBuffer()));
    }
  }

  const files = buildPermanentCopy({ list, records, images });
  for (const [name, content] of files) {
    const path = join(out, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }
  console.log(`${list.pieces.length} pieces saved to ${out}.`);
  if (list.waiting.length > 0) {
    console.log(`Not saved, no record written yet: ${list.waiting.join(', ')}`);
  }
}

/** The Internet Archive often answers an upload with a redirect to the machine
 *  that should take it. fetch drops the key when it follows one, so follow it
 *  here, and only ever to another archive.org address. */
async function upload(url: string, init: RequestInit): Promise<void> {
  let target = url;
  for (let hop = 0; hop < 5; hop += 1) {
    const response = await request(target, { ...init, redirect: 'manual' });
    if (response.status !== 307) return;
    const next = new URL(response.headers.get('location') ?? '', target);
    if (next.protocol !== 'https:' || !next.hostname.endsWith('.archive.org')) {
      throw new Error(`${url}: redirected somewhere unexpected (${next.origin})`);
    }
    target = next.href;
  }
  throw new Error(`${url}: too many redirects`);
}

function filesIn(folder: string): string[] {
  return readdirSync(folder, { recursive: true })
    .map((name) => join(folder, String(name)))
    .filter((path) => statSync(path).isFile() && !relative(folder, path).startsWith('.git'));
}

async function send(folder: string): Promise<void> {
  const { IA_ACCESS_KEY: access, IA_SECRET_KEY: secret } = process.env;
  if (!access || !secret) throw new Error('Set IA_ACCESS_KEY and IA_SECRET_KEY first.');
  const names = filesIn(folder).map((path) => relative(folder, path)).sort();
  // index.html goes first: the first upload creates the item and its title.
  names.sort((left, right) => Number(right === 'index.html') - Number(left === 'index.html'));
  for (const name of names) {
    await upload(`https://s3.us.archive.org/${ARCHIVE_ITEM}/${name.split('/').map(encodeURIComponent).join('/')}`, {
      method: 'PUT',
      headers: {
        authorization: `LOW ${access}:${secret}`,
        'x-archive-auto-make-bucket': '1',
        'x-archive-queue-derive': '0',
        'x-archive-meta-mediatype': 'data',
        'x-archive-meta-title': 'The Artwork Registry of Adrian Rasmussen',
        'x-archive-meta-creator': 'Adrian Rasmussen',
        'x-archive-meta-description': 'A permanent public copy of the artwork registry. Open index.html to begin.',
      },
      body: readFileSync(join(folder, name)),
    });
  }
  console.log(`${names.length} files sent to https://archive.org/details/${ARCHIVE_ITEM}`);
}

const [command, folder, flag, previous] = process.argv.slice(2);
if (command === 'build' && folder && (!flag || (flag === '--previous' && previous))) {
  await build(folder, previous ?? null);
} else if (command === 'send' && folder && !flag) {
  await send(folder);
} else {
  console.error('Usage: permanent-copy.ts build <out-dir> [--previous <dir>] | send <dir>');
  process.exit(1);
}
