/**
 * The words beside the forming piece on the opening, written by Adrian for this place
 * on 28 December 2026. The piece speaks of being felt, then of how it comes; the grid
 * is a second door, over the globe (OPENING_ATLAS): "If someone is not interested in
 * this grid, maybe it doesn't speak to them. It's also about the feeling of the art,
 * the connection of the art, the process" (27 December).
 *
 * His words, spoken whole by him at 13:07 UTC the same day; only slips of dictation were
 * mended ("mine leaves"). "The Mystery" has a capital because it is a name, not a puzzle about
 * what a piece means. "The present is now": "it's invoking people into the present moment
 * here." Change them only for him. His first version (PR 509) and the one settled line by
 * line (PR 511) are in this file's history, if he wants to go back.
 */
export const OPENING_INVOCATION = {
  lines: [
    'Every creation holds a meaning, with no need for an explanation. It expresses something else, which emerges from the depth of the Mystery.',
    'Give it space and you will feel it. A shift, curiosity, wonder.',
    'Through creation, my mind leaves and I enter a current found beyond thought.',
    'The thoughts come later. But the present is now.',
    'I find it in the contour of every curve.',
  ],
  /** All the label says under the piece's name (Adrian, 28 December, 13:08 UTC: "say metamorphosis, then multi-dimensional art. Remove everything else"). */
  kind: 'Multi-dimensional art',
  invite: 'Step into this piece',
  /** The plate's small title, the same place as "How it is made" on the left (18 December: how the sides fit together). */
  head: 'About this piece',
};

/**
 * The panel on the other side of the piece: how it is made. Adrian, 17 December 2026:
 * "a lot of people think what I do could be AI generated, it's not physical, it's not
 * real. So this little panel on the side is really breaking it down." No step for
 * putting it on the wall.
 *
 * The steps, their order and the words beside them are his (28 December 2026: drawing comes
 * first). The link at the foot is PROPOSED, not yet approved by him.
 */
export const OPENING_MAKING = {
  status: 'proposed' as 'proposed' | 'approved',
  title: 'How it is made',
  steps: {
    drawn: { name: 'Drawn', note: 'with my hands' },
    designed: { name: 'Designed', note: 'on the computer' },
    cutting: { name: 'Cut', note: 'layer by layer' },
    painting: { name: 'Painted', note: 'by airbrush' },
    crystals: { name: 'Crystals', note: 'cut and shaped' },
  },
  go: 'See the making',
};

/**
 * Adrian, 17 December 2026, 03:07: the opening is one story. You meet him (the film and
 * "Formless into form"), then Metamorphosis, then the Atlas, then the collection, then his
 * writings, and last, commissioning your own piece. Each part speaks from the same tag box.
 *
 * His own words, word for word from his live home page, unless a line says PROPOSED.
 */
/**
 * The Atlas for someone who has never met it, one idea at a time. His, 28 December
 * 2026, 13:11 UTC: "Understanding the atlas should really break it down."
 */
export const ATLAS_LINES = ['All creations live here.', 'Each piece is one light of many.', 'Together we light up the planet.'];
export const OPENING_ATLAS = {
  eyebrow: 'The Atlas',
  title: 'Every piece, a light',
  /**
   * His, written for this place on 28 December 2026, whole and in order. Only slips of
   * the dictation were mended (and "holds that" became "connects you to that" on his yes, 28 December:
   * "love isn't held", the piece is the way back to it, like a photo). Mended: "it's light", "peace", "continues news to remind" (continuously, he confirmed), "is one of".
   */
  his: 'When you infuse your love into this art, its light shines brighter. The layers increase, and its meaning deepens.',
  what: 'And your piece connects you to that as you feel it. It continuously reminds you of what it contains, and one day when we leave this planet, our love is still found, as one of the many layers of this artwork.',
  walk: 'Walk the globe',
  dreams: 'Read the dreams',
};

export const OPENING_COLLECTION = {
  eyebrow: 'The collection',
  title: 'Every work',
  /** His, from the live home page. */
  line: 'Some you hang on the wall. Some you wear. Some you sit with. Some you walk into. These are not decoration. They are portals.',
  go: 'Step into the collection',
};

export const OPENING_WRITINGS = {
  eyebrow: 'Writings',
  /** His statement, from the live home page. */
  quote: 'Art is the experience of listening, bringing what is felt from the whispers into form. Creating the artifacts of the future in reverence of this moment.',
  /** His, the live home page's line under "From the Writings". */
  line: 'Between the endless ceremony, art is our prayer.',
  go: 'Read the writings',
};

export const OPENING_COMMISSION = {
  eyebrow: 'Commission',
  /** R40, Adrian 19 Dec 11:47: from the collection "to or have me create something one of a kind unique for your business or personal". Shaped from his words. */
  heading: 'Or have me create one',
  title: 'Something one of a kind, unique to your business or your personal space.',
  /** His, from the live home page. */
  line: 'Every piece begins with a conversation.',
  go: 'Begin a conversation',
};

/**
 * The first screen, under the studio film (R36, Adrian 19 Dec 06:45: "I am not Bali", remove
 * "Bringing the formless into form", "this is above the fold ... how important this is for business").
 * Who (his name), what (his own line from the live site), and the two ways that bring in
 * business: the works and a commission. His About page stays in the menu.
 * The eyebrow is PROPOSED; the line is his.
 */
export const OPENING_FIRST = {
  status: 'proposed' as 'proposed' | 'approved',
  eyebrow: 'Multidimensional art, made by hand',
  name: 'Adrian Rasmussen',
  line: 'From intimate talismans to immersive spaces. Woven from light, geometry, and intention.',
  /** His, 28 December 2026, 13:09 UTC, in place of "Art is the reminder, and you are the key." It speaks to the person looking. */
  feel: 'Art is the door and you are the key.',
  works: { label: 'Explore the works', to: '/creations' },
  artist: { label: 'Commission a piece', to: '/commission' },
};

/** What the opening leaves a visitor with, above the three ways in. His, the last line of what he wrote on 28 December 2026. */
export const OPENING_CLOSE = 'Honor the past, live in the present, and create for the future.';

/**
 * The invitation after the globe (Adrian, 28 December 2026: "have it be an
 * invitation for participation"). The question is his (29 December 2026,
 * 05:37 UTC), without "standing": "The person might be sitting also." So is the start of an answer in the empty box, from
 * his words beside Metamorphosis. `kept` is his, from the locked collector wording
 * (todo/plans/collector-screen-wording.md, "It carries on"). The rest are the
 * small working words of a form, reused from the fire a piece opens to guests.
 */
export const OPENING_LAYER = {
  question: 'In this moment, what do you feel in front of this?',
  words: 'A few words',
  start: 'A shift, curiosity, wonder',
  name: 'Your first name, if you like',
  place: 'Place them',
  seen: 'Your words and your name are shown with this piece, for everyone who finds it.',
  kept: 'Hundreds of years from now, whoever is fortunate enough to caretake this art will feel the love you have infused it with today.',
  more: 'Leave it a few words',
};
