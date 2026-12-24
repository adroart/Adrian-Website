#!/usr/bin/env node
/**
 * Makes a small website from ledger.txt alone:
 *
 *   npm run ledger:site -- ledger.txt a-new-folder
 *
 * Put the folder on any host that shows plain websites. The ledger is its first
 * page, and every engraved and printed code opens its piece there.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { firstChanged } from '../../utils/openLedger.ts';
import { siteFromLedger } from './plain-folder.mjs';

const [from, to] = process.argv.slice(2);
if (!from || !to) throw new Error('Use: npm run ledger:site -- ledger.txt a-new-folder');
if (existsSync(to)) throw new Error('That folder is already there. Give the name of a new one.');
const text = readFileSync(from, 'utf8');
const files = await siteFromLedger(text);
for (const [path, content] of files) {
  mkdirSync(dirname(join(to, path)), { recursive: true });
  writeFileSync(join(to, path), content);
}
const changed = await firstChanged(text);
if (changed !== null) console.log(`Line ${changed} is not as it was written, or a line before it is missing. Compare this file with another copy.`);
console.log(`Made ${files.size} files in ${to}.`);
