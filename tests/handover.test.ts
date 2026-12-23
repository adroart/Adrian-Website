import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { HANDED_ON, STAYS_BEHIND, handoverOf } from '../utils/handover';
import { cardsPaper } from '../utils/cardsPaper';
import { joinCards, keyFromCards, makeCards, readCard } from '../utils/cards';
import { LEFT_OUT, openDatabase, readWholeCopy, restoreSql, type CopyDatabase } from '../utils/wholeCopy';
import { handoverStatus, lockedHandover, saveHandoverKey } from '../functions/api/_lib/handover.js';

const root = new URL('../', import.meta.url);

function d1(db: DatabaseSync): CopyDatabase {
  const prepare = (sql: string) => ({ all: async () => ({ results: db.prepare(sql).all() as Record<string, unknown>[] }) });
  return { prepare, batch: (list) => Promise.all(list.map((s) => s.all())) };
}

/** Every migration, then one row in every table. Each text says which table and column it is from. */
function filled() {
  const db = new DatabaseSync(':memory:');
  for (const name of readdirSync(new URL('migrations', root)).filter((f) => f.endsWith('.sql')).sort()) {
    db.exec(readFileSync(new URL(`migrations/${name}`, root), 'utf8'));
  }
  db.exec('PRAGMA foreign_keys = OFF; PRAGMA ignore_check_constraints = ON;');
  for (const t of db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger'").all()) db.exec(`DROP TRIGGER "${t.name}"`);
  const tables = (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite\\_%' ESCAPE '\\'").all() as { name: string }[]).map((r) => r.name);
  for (const table of tables) {
    const columns = db.prepare(`PRAGMA table_info("${table}")`).all() as { name: string; type: string }[];
    db.exec(`DELETE FROM "${table}"`);
    db.prepare(`INSERT INTO "${table}" (${columns.map((c) => `"${c.name}"`).join(',')}) VALUES (${columns.map(() => '?').join(',')})`)
      .run(...columns.map((c, i) => (/INT|REAL|NUM/i.test(c.type) ? i + 1 : `<${table}.${c.name}>`)));
  }
  return { db, tables };
}

/** The private bucket, in memory. */
function bucket() {
  const held = new Map<string, string>();
  return {
    held,
    get: async (key: string) => (held.has(key) ? { text: async () => held.get(key)! } : null),
    put: async (key: string, value: string) => { held.set(key, value); },
  };
}

describe('the handover file', () => {
  it('has a decision for every table, so a new one cannot slip in or be forgotten', () => {
    const { tables } = filled();
    const decided = [...Object.keys(HANDED_ON), ...Object.keys(STAYS_BEHIND), ...Object.keys(LEFT_OUT)];
    assert.deepEqual(tables.filter((t) => !decided.includes(t)), [], 'say in utils/handover.ts whether these may be handed on');
    assert.deepEqual(decided.filter((t) => !tables.includes(t)), [], 'these no longer exist');
    assert.equal(new Set(decided).size, decided.length, 'a table is in two lists');
  });

  it('has no column that looks like money, a message or a code unless it is emptied', () => {
    const { db } = filled();
    const allowed = new Set([
      'keeper_pieces.recovery_code_hash', 'keeper_pieces.ownership_code_key_version', // the fingerprint that recognises a true code
    ]);
    for (const [table, rule] of Object.entries(HANDED_ON)) {
      for (const { name } of db.prepare(`PRAGMA table_info("${table}")`).all() as { name: string }[]) {
        if (!/cents|amount|price|value_raw|total|stripe|note|ownership|recovery_code|accesstoken$|refreshtoken$|idtoken$/i.test(name)) continue;
        assert.ok(Object.hasOwn({ ...rule.without, ...rule.blank }, name) || allowed.has(`${table}.${name}`), `${table}.${name}`);
      }
    }
  });

  it('points only at things that came along', () => {
    const { db } = filled();
    for (const table of Object.keys(HANDED_ON)) {
      for (const { table: to } of db.prepare(`PRAGMA foreign_key_list("${table}")`).all() as { table: string }[]) {
        assert.ok(Object.hasOwn(HANDED_ON, to), `${table} needs ${to}`);
      }
    }
  });

  it('rebuilds a whole site in which only the handed on rows are filled', async () => {
    const { db, tables } = filled();
    const back = new DatabaseSync(':memory:');
    back.exec(restoreSql(handoverOf(await readWholeCopy(d1(db)))));
    for (const table of tables) {
      const [row] = back.prepare(`SELECT * FROM "${table}"`).all();
      if (!(table in HANDED_ON)) { assert.equal(row, undefined, table); continue; }
      const expected = { ...db.prepare(`SELECT * FROM "${table}"`).get()! };
      for (const [emptied, value] of [[HANDED_ON[table].without, null], [HANDED_ON[table].blank, '']] as const) {
        for (const column of Object.keys(emptied ?? {})) {
          assert.ok(column in expected, `${table}.${column} no longer exists`);
          expected[column] = value;
        }
      }
      assert.deepEqual({ ...row }, expected, table);
    }
  });

  it('is locked by the site with a key only the cards bring back', async () => {
    const { db } = filled();
    const { key, cards } = await makeCards({ count: 5, needed: 3 });
    const store = bucket();
    const env = { DB: d1(db), ARTWORK_REGISTRY_BACKUP: store, REGISTRY_RECOVERY_EXPORT_KEY: Buffer.alloc(32, 7).toString('base64'), REGISTRY_RECOVERY_EXPORT_KEY_ID: 'k1' };
    await assert.rejects(lockedHandover(env), /handover_not_made/);
    await assert.rejects(saveHandoverKey(env, { key: 'short', keyId: 'cards-1', count: 5, needed: 3 }), /handover_key_invalid/);
    await saveHandoverKey(env, { key, keyId: 'cards-1', count: 5, needed: 3 });
    assert.doesNotMatch(JSON.stringify([...store.held]), new RegExp(key.slice(0, 20).replace(/[+/]/g, '\\$&')));
    assert.deepEqual(Object.keys((await handoverStatus(env))!), ['keyId', 'count', 'needed', 'madeAt']);
    const file = await lockedHandover(env);
    const opened = await openDatabase(file, { key: await keyFromCards([4, 0, 2].map((i) => cards[i].join(' '))), keyId: 'cards-1' });
    assert.ok(opened.tables.keeper_pieces.rows.length);
    assert.equal(opened.tables.invoices, undefined);

    // New cards lock what comes after them. The old ones do not open it.
    const second = await makeCards({ count: 3, needed: 2 });
    await saveHandoverKey(env, { key: second.key, keyId: 'cards-2', count: 3, needed: 2 });
    await assert.rejects(openDatabase(await lockedHandover(env), { key, keyId: 'cards-2' }), /copy_cannot_open/);
  });
});

describe('the cards', () => {
  it('open together in any order, and fewer do nothing', async () => {
    const { key, cards } = await makeCards({ count: 5, needed: 3 });
    const text = cards.map((c) => c.join(' '));
    for (const three of [[0, 1, 2], [4, 2, 0], [1, 3, 4]]) assert.equal(await keyFromCards(three.map((i) => text[i])), key);
    assert.equal(await keyFromCards(text), key);
    await assert.rejects(keyFromCards([text[0], text[1]]), /cards_too_few:3/);
    await assert.rejects(keyFromCards([text[0], text[1], text[1]]), /card_twice/);
    // Two honest cards and one that lies about being the third.
    const [a, b, c] = text.slice(0, 3).map(readCard);
    await assert.rejects(joinCards([a, b, { ...c, value: c.value.map((n) => n ^ 1) }]), /cards_do_not_fit/);
    const other = await makeCards({ count: 5, needed: 3 });
    await assert.rejects(keyFromCards([text[0], text[1], other.cards[2].join(' ')]), /cards_of_different_sets/);
  });

  it('forgive how a hand types, and name the mistake', async () => {
    const { cards } = await makeCards({ count: 5, needed: 3 });
    const [card] = cards;
    const same = readCard(card.join(' '));
    assert.deepEqual(readCard(`1. ${card.map((w) => w[0].toUpperCase() + w.slice(1)).join(',\n 2) ')} `), same);
    assert.deepEqual(readCard(card.map((w) => w.slice(0, 4)).join(' ')), same);
    assert.throws(() => readCard(card.slice(1).join(' ')), /card_length:19/);
    assert.throws(() => readCard(['zzzz', ...card.slice(1)].join(' ')), /card_word:zzzz/);
    const swapped = [...card];
    const at = swapped.findIndex((w, i) => w !== swapped[i + 1]);
    [swapped[at], swapped[at + 1]] = [swapped[at + 1], swapped[at]];
    assert.throws(() => readCard(swapped.join(' ')), /card_mistyped/);
  });

  it('follow the published standard: they open what its own program made', async () => {
    const made = JSON.parse(readFileSync(new URL('fixtures/slip39-cards.json', import.meta.url), 'utf8')) as { secret: string; needed: number; cards: string[] }[];
    for (const { secret, needed, cards } of made) {
      assert.equal(Buffer.from(await joinCards(cards.slice(-needed).map(readCard))).toString('hex'), secret);
      assert.equal(Buffer.from(await joinCards(cards.slice(0, needed).map(readCard))).toString('hex'), secret);
    }
  });

  it('refuse a set where one card is enough or none may be lost', async () => {
    for (const wrong of [{ count: 5, needed: 1 }, { count: 3, needed: 3 }, { count: 10, needed: 3 }, { count: 4.5, needed: 2 }]) {
      await assert.rejects(makeCards(wrong), /cards_count/);
    }
  });

  it('print one to a page, each with its own words and none of the others', async () => {
    const { cards } = await makeCards({ count: 3, needed: 2 });
    const pages = cardsPaper({ cards, needed: 2, keyId: 'cards-1', madeAt: '2026-12-23' }).split('<section').slice(1);
    assert.equal(pages.length, 3);
    pages.forEach((page, i) => {
      const words = [...page.matchAll(/<li>([a-z]+)<\/li>/g)].map((m) => m[1]);
      assert.deepEqual(words, cards[i]);
    });
    assert.doesNotMatch(pages.join(''), /—|https?:/);
  });
});
