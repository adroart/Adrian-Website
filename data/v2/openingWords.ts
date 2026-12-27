/**
 * The words beside the forming piece on the opening. Adrian, 27 December 2026, on
 * what should bring people in: "inter connection., legacy, putting your intention in
 * to strengthen the meaning and the value of the art for you, putting your love into
 * something, passing it on to your family. You have so m much information that I
 * wrote about it."
 *
 * So they are his own, word for word, from the four screens he wrote for the person
 * who receives a piece (todo/plans/collector-screen-wording.md section 4), which until
 * now only an owner ever saw. The fourth of them, the grid, is said over the globe
 * (OPENING_ATLAS.what). tests/v2-opening-words.test.ts holds every line to that document.
 */
export const OPENING_INVOCATION = {
  lines: [
    { head: 'You felt the pull', body: 'Perhaps it was beauty. Or the story. Or just a feeling beyond words.' },
    { head: 'When you focus your love, it grows', body: 'Infuse your love into this art and its light shines brighter.' },
    { head: 'It carries on', body: 'Hundreds of years from now, whoever is fortunate enough to caretake this art will feel the love you have infused it with today.' },
  ],
  invite: 'Step into this piece',
  /** The plate's small title, the same place as "How it is made" on the left (18 December: how the sides fit together). */
  head: 'About this piece',
};

/**
 * The panel on the other side of the piece: how it is made. Adrian, 17 December 2026:
 * "a lot of people think what I do could be AI generated, it's not physical, it's not
 * real. So this little panel on the side is really breaking it down." The five steps
 * and their order are his: "Design has to do with the computer setup. Drawn is hand.
 * Airbrush is also hand. Crystal would be cutting and shaping crystals." No step for
 * putting it on the wall.
 *
 * The step names are his. The few words beside each name and the link at the foot are
 * PROPOSED, drawn from his sentences above, not yet approved by him.
 */
export const OPENING_MAKING = {
  status: 'proposed' as 'proposed' | 'approved',
  title: 'How it is made',
  steps: {
    designed: { name: 'Designed', note: 'on the computer' },
    drawn: { name: 'Drawn', note: 'by hand' },
    cutting: { name: 'Cut', note: 'layer by layer' },
    painting: { name: 'Airbrushed', note: 'by hand' },
    crystals: { name: 'Crystal', note: 'cut and shaped' },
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
export const OPENING_ATLAS = {
  eyebrow: 'The Atlas',
  title: 'Every piece, a light',
  /** His, from the live home page (he pasted it in his 03:07 note to tie into the globe). */
  his: 'My creations bring people together. They have a way of speaking directly through the heart.',
  /** His, the grid screen of the four (see OPENING_INVOCATION). */
  what: 'The ones who hold these creations feel it too. They weave a grid across the planet. And you are a part of that.',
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
  /** His, from the settled words on the grid (data/v2/gridWords.ts, pillar). It speaks to the person looking; it explains nothing. */
  feel: 'Meaning is made by putting love into something.',
  works: { label: 'Explore the works', to: '/creations' },
  artist: { label: 'Commission a piece', to: '/commission' },
};
