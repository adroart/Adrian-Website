/**
 * The words people leave for a piece on Mandala Codes, read into the same
 * piece's fire here (canon/journeys.md, J16). One piece, one fire, whichever
 * site someone stood on when they wrote. Adrian, 24 December 2026: "I'm trying
 * to integrate the dream system and the fire and all this together. What is it
 * located in? Is it Mandala Codes or Adrian Rasmussen?"
 *
 * Reading only. Mandala Codes keeps those words and looks after them: what
 * Adrian hides there is gone from here within a minute, because nothing is
 * copied. Its public read (GET /api/wall) never carries an email. If it cannot
 * be reached, the fire here opens with its own words, as before.
 *
 * Only for a work's own wall, never for one physical piece's fire (AR-...): the
 * words on Mandala Codes belong to the design, not to an original in a home.
 */
const SOURCE = 'https://mandalacodes.com/api/wall';
const WAIT_MS = 2500;
const FRESH_SECONDS = 60;
const TAG = /^[a-z0-9._]{2,30}$/;

const short = (value, max) => (typeof value === 'string' && value.trim() && value.length <= max ? value.trim() : null);

/** One public intention as a post on the wall, or null when it is not the shape we know. */
export function wordsFromMandala(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = short(raw.id, 80);
  const pieceId = short(raw.pieceId, 64);
  const body = short(raw.text, 2000);
  const at = typeof raw.createdAt === 'string' ? Date.parse(raw.createdAt) : NaN;
  if (!id || !pieceId || !body || !Number.isFinite(at)) return null;
  const handle = short(raw.instagram, 30)?.toLowerCase() ?? null;
  const tag = handle && TAG.test(handle) ? handle : null;
  return {
    pieceId,
    post: {
      id: `mandalacodes:${id}`,
      body,
      createdAt: new Date(at).toISOString(),
      writer: {
        name: short(raw.name, 80) ?? 'Someone',
        tag,
        links: tag ? [{ kind: 'instagram', url: `https://www.instagram.com/${tag}/` }] : [],
        guest: true,
      },
      from: 'mandalacodes',
      answers: [],
    },
  };
}

/** Every public word there, or one piece's. Never throws: no answer is no words. */
export async function readMandalaWords(pieceId = null, fetcher = fetch) {
  try {
    const url = pieceId ? `${SOURCE}?pieceId=${encodeURIComponent(pieceId)}` : SOURCE;
    const response = await fetcher(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(WAIT_MS),
      cf: { cacheEverything: true, cacheTtl: FRESH_SECONDS },
    });
    if (!response.ok) return [];
    const body = await response.json();
    const found = Array.isArray(body?.intentions) ? body.intentions.map(wordsFromMandala).filter(Boolean) : [];
    return pieceId ? found.filter((word) => word.pieceId === pieceId) : found;
  } catch {
    return [];
  }
}

/**
 * The first page of a work's wall with the words left on Mandala Codes among
 * its own, newest first. The mark for the first words it ever held goes to
 * whichever is truly first, when the whole wall is in view.
 */
export function gatherWords(wall, words) {
  if (!words.length) return wall;
  const posts = [...wall.posts, ...words.map((word) => word.post)]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  if (!wall.next) {
    const first = posts[posts.length - 1];
    return { ...wall, posts: posts.map(({ first: _was, ...post }) => (post.id === first.id ? { ...post, first: true } : post)) };
  }
  return { ...wall, posts };
}
