/**
 * Launch day, row 8c (canon/launch-plan.md, "Words left before launch"): which
 * words people left at /v2 can come along, and the SQL that brings them.
 * Pure: it reads rows and returns rows or text. scripts/v2/launch-words.mjs runs it.
 */
const COLUMNS = {
  piece_wall_posts: ['id', 'artwork_id', 'author_user_id', 'parent_id', 'body', 'created_at', 'approved_at', 'removed_at', 'removed_by', 'removed_reason'],
  piece_wall_guests: ['post_id', 'name', 'instagram', 'ip_hash', 'created_at'],
  piece_wall_guest_ways: ['post_id', 'website', 'email', 'confirmed_at', 'stopped_at', 'created_at'],
  guest_words_claims: ['post_id', 'user_id', 'proved_by', 'claimed_at'],
  words_added: ['id', 'target_kind', 'target_id', 'author_user_id', 'body', 'idempotency_key', 'created_at', 'destroyed_at'],
};
export const WORD_TABLES = Object.keys(COLUMNS);

const isGuest = (id) => /^guest-/.test(id ?? '');
const mail = (v) => String(v ?? '').trim().toLowerCase();
const byId = (rows, key) => new Map((rows ?? []).map((r) => [r[key], r]));

/**
 * @param from  rows of the preview: each of WORD_TABLES, `user` (id, email), `removed` (post ids taken down by a keeper)
 * @param to    rows of the live database: `user` (id, email), `codes` (registered AR- codes)
 * @returns one entry per post, oldest first: { post, name, can, why, rows }
 */
export function listWords(from, to) {
  const liveByMail = new Map((to.user ?? []).map((u) => [mail(u.email), u.id]));
  const previewUser = byId(from.user, 'id');
  // A guest's mark is made on their own phone, so it means the same on both sites. An account's does not.
  const livePerson = (id) => (isGuest(id) ? id : liveByMail.get(mail(previewUser.get(id)?.email)) ?? null);
  const posts = byId(from.piece_wall_posts, 'id');
  const guests = byId(from.piece_wall_guests, 'post_id');
  const ways = byId(from.piece_wall_guest_ways, 'post_id');
  const claims = byId(from.guest_words_claims, 'post_id');
  const taken = new Set(from.removed ?? []);
  const codes = new Set(to.codes ?? []);
  const verdicts = new Map();

  const judge = (post) => {
    if (verdicts.has(post.id)) return verdicts.get(post.id);
    const author = livePerson(post.author_user_id);
    const parent = post.parent_id ? posts.get(post.parent_id) : null;
    let why = '';
    if (post.removed_at || taken.has(post.id)) why = 'taken down';
    else if (/^AR-/.test(post.artwork_id) && !codes.has(post.artwork_id)) why = 'its piece is not registered on the live site';
    else if (!author) why = 'its writer has no account on the live site';
    else if (isGuest(post.author_user_id) && !guests.has(post.id)) why = 'its guest record is missing';
    else if (post.parent_id && (!parent || !judge(parent).can)) why = 'the words it answers stay behind';
    const rows = { piece_wall_posts: [{ ...post, author_user_id: author }] };
    if (guests.has(post.id)) rows.piece_wall_guests = [guests.get(post.id)];
    if (ways.has(post.id)) rows.piece_wall_guest_ways = [ways.get(post.id)];
    const claim = claims.get(post.id);
    const claimant = claim ? livePerson(claim.user_id) : null;
    if (claimant) rows.guest_words_claims = [{ ...claim, user_id: claimant }];
    // The live database refuses an addition from anyone but the words' own writer.
    const writer = claimant ?? author;
    const additions = (from.words_added ?? []).filter((a) => a.target_kind === 'post' && a.target_id === post.id);
    const moved = additions.map((a) => ({ ...a, author_user_id: livePerson(a.author_user_id) })).filter((a) => writer && a.author_user_id === writer);
    if (moved.length) rows.words_added = moved;
    const verdict = { post, name: guests.get(post.id)?.name ?? '', can: !why, why, rows, additions: moved.length, additionsLeft: additions.length - moved.length };
    verdicts.set(post.id, verdict);
    return verdict;
  };
  return [...posts.values()].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id)).map(judge);
}

const quote = (v) => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);

/** The SQL for the chosen posts. Safe to run twice. Throws if a chosen one cannot come, so nothing is left out quietly. */
export function carryOverSql(list, chosen) {
  const want = new Set(chosen);
  const found = list.filter((e) => want.has(e.post.id));
  const unknown = [...want].filter((id) => !found.some((e) => e.post.id === id));
  if (unknown.length) throw new Error(`not in the list: ${unknown.join(', ')}`);
  for (const e of found) {
    if (!e.can) throw new Error(`${e.post.id} cannot come: ${e.why}`);
    if (e.post.parent_id && !want.has(e.post.parent_id)) throw new Error(`${e.post.id} answers ${e.post.parent_id}, which was not chosen`);
  }
  // First words before answers, whatever their dates say.
  const ordered = [...found.filter((e) => !e.post.parent_id), ...found.filter((e) => e.post.parent_id)];
  const lines = [];
  for (const table of WORD_TABLES) {
    for (const e of ordered) {
      for (const row of e.rows[table] ?? []) {
        const key = COLUMNS[table][0];
        // NOT EXISTS, not OR IGNORE: a refused row must stop the run, never vanish.
        lines.push(`INSERT INTO ${table} (${COLUMNS[table].join(', ')}) SELECT ${COLUMNS[table].map((c) => quote(row[c])).join(', ')} WHERE NOT EXISTS (SELECT 1 FROM ${table} WHERE ${key} = ${quote(row[key])});`);
      }
    }
  }
  return `${lines.join('\n')}\n`;
}
