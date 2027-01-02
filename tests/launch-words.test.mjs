/** Launch day, row 8c: words left at /v2 come along once, unchanged, and nothing else does (canon/launch-plan.md). */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { describe, it } from 'node:test';

import { carryOverSql, listWords } from '../scripts/lib/wordsCarryOver.mjs';

const migration = (name) => readFileSync(new URL(`../migrations/${name}`, import.meta.url), 'utf8');
const live = () => {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE collector_dreams (id TEXT, author_user_id TEXT); CREATE TABLE collector_garden_answers (id TEXT, author_user_id TEXT, destroyed_at TEXT);');
  for (const f of ['063_piece_walls.sql', '065_piece_wall_guests.sql', '067_guest_book_ways.sql', '072_words_added.sql']) db.exec(migration(f));
  return db;
};
const at = (n) => `2026-12-29T00:00:0${n}.000Z`;
const post = (id, n, more = {}) => ({ id: `pwp-${id}`, artwork_id: 'UL-102', author_user_id: `guest-${id}`, parent_id: null, body: `It's ${id}`, created_at: at(n), approved_at: at(n), removed_at: null, removed_by: null, removed_reason: null, ...more });
const guest = (id, n) => ({ post_id: `pwp-${id}`, name: `N ${id}`, instagram: null, ip_hash: 'a'.repeat(32), created_at: at(n) });
const added = (id, target, author) => ({ id: `wad-${id}`, target_kind: 'post', target_id: `pwp-${target}`, author_user_id: author, body: 'And more', idempotency_key: `key-${id}-0000`, created_at: at(8), destroyed_at: null });

const from = {
  piece_wall_posts: [
    post('first', 2), post('answer', 1, { parent_id: 'pwp-first' }), post('gone', 3, { removed_at: at(4), removed_by: 'writer' }),
    post('hidden', 3), post('under', 4, { parent_id: 'pwp-hidden' }), post('practice', 5, { artwork_id: 'AR-PRACTICE' }),
    post('known', 6, { author_user_id: 'preview-ana' }), post('stranger', 7, { author_user_id: 'preview-bo' }), post('claimed', 7),
  ],
  piece_wall_guests: [guest('first', 2), guest('answer', 1), guest('gone', 3), guest('hidden', 3), guest('under', 4), guest('practice', 5), guest('claimed', 7)],
  piece_wall_guest_ways: [{ post_id: 'pwp-first', website: 'https://example.test', email: 'g@example.test', confirmed_at: null, stopped_at: null, created_at: at(2) }],
  guest_words_claims: [{ post_id: 'pwp-claimed', user_id: 'preview-ana', proved_by: 'device', claimed_at: at(8) }],
  words_added: [added('one', 'known', 'preview-ana'), added('two', 'claimed', 'preview-ana')],
  removed: ['pwp-hidden'],
  user: [{ id: 'preview-ana', email: 'Ana@example.test' }, { id: 'preview-bo', email: 'bo@example.test' }],
};
const to = { user: [{ id: 'live-ana', email: 'ana@example.test' }], codes: [] };

describe('words left at /v2 before launch', () => {
  const list = listWords(from, to);
  const why = Object.fromEntries(list.map((e) => [e.post.id.slice(4), e.why]));

  it('says what can come and why the rest stays behind', () => {
    assert.deepEqual(why, {
      answer: '', first: '', gone: 'taken down', hidden: 'taken down', under: 'the words it answers stay behind',
      practice: 'its piece is not registered on the live site', known: '', stranger: 'its writer has no account on the live site', claimed: '',
    });
    assert.equal(listWords(from, { ...to, codes: ['AR-PRACTICE'] }).find((e) => e.post.id === 'pwp-practice').can, true);
  });

  it('brings the chosen ones, once, word for word, under the live account', () => {
    const db = live();
    const sql = carryOverSql(list, ['pwp-answer', 'pwp-first', 'pwp-known', 'pwp-claimed']);
    db.exec(sql);
    db.exec(sql);
    const rows = db.prepare('SELECT id, author_user_id, body, created_at FROM piece_wall_posts ORDER BY id').all().map((r) => ({ ...r }));
    assert.deepEqual(rows.map((r) => r.id), ['pwp-answer', 'pwp-claimed', 'pwp-first', 'pwp-known']);
    assert.equal(rows[2].body, "It's first");
    assert.equal(rows[2].created_at, at(2));
    assert.equal(rows[3].author_user_id, 'live-ana');
    assert.equal(db.prepare('SELECT count(*) n FROM piece_wall_guests').get().n, 3);
    assert.equal(db.prepare('SELECT email FROM piece_wall_guest_ways').get().email, 'g@example.test');
    assert.equal(db.prepare('SELECT user_id FROM guest_words_claims').get().user_id, 'live-ana');
    assert.deepEqual(db.prepare('SELECT DISTINCT author_user_id a FROM words_added').all().map((r) => r.a), ['live-ana']);
    assert.equal(db.prepare('SELECT count(*) n FROM words_added').get().n, 2);
  });

  it('refuses a choice it cannot keep whole', () => {
    assert.throws(() => carryOverSql(list, ['pwp-gone']), /taken down/);
    assert.throws(() => carryOverSql(list, ['pwp-answer']), /was not chosen/);
    assert.throws(() => carryOverSql(list, ['pwp-nobody']), /not in the list/);
  });
});
