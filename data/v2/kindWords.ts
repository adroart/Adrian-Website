/**
 * Kind words: what people say about Adrian and his work (canon/rulings.md
 * W-row "Kind words", Adrian 14:27 UTC 16 December 2026: "I like to keep it
 * classy ... some people are like, damn, this guy's really good, and I love
 * what happened. We might not see the works on there.").
 *
 * There is no page of testimonials. Each word lives where it is true:
 *
 * - `working`: how it was to work with him (trust, the process, how it
 *   felt). Shown on the commission door it belongs to.
 * - `living`: a caretaker on living with one piece. Shown on that piece's
 *   page, and only there.
 * - `admiration`: "this is really good", often with no work to show. Shown
 *   in a short row on the Adrian page. When the work cannot be seen, the
 *   signature may name it in words (`about`), never with a picture that is
 *   not of it.
 *
 * Every word is signed (a first name or a role, and a place), set as type
 * only: no stars, no logos, no portraits, no counts.
 *
 * Real words are shown only once Adrian has the person's yes (`approved`,
 * the date), signed the way they agreed. Samples are marked `sample`, carry
 * the small Sample stamp, and show on the version 2 preview only, never on
 * the live site (components/v2/words/KindWords.tsx, isPreview).
 */

export type KindWordsKind = 'working' | 'living' | 'admiration';
export type CommissionDoor = 'personal' | 'spaces';

export interface KindWords {
  id: string;
  kind: KindWordsKind;
  /** Their words, unchanged apart from spelling. Short where possible. */
  words: string;
  /** A first name, or a role such as "Hotel owner", as they agreed to be signed. */
  name: string;
  /** One line of their own words, shown large above the rest. Must appear in `words`. */
  pull?: string;
  /** City, region or country. */
  place?: string;
  /** What it was about, in words, when there is no picture of it ("An altar piece, 2023"). */
  about?: string;
  /** `working`: which commission door. */
  door?: CommissionDoor;
  /** `living`: the piece it is about. */
  workId?: string;
  /** Real words: the date Adrian had their yes to show them, signed this way. */
  approved?: string;
  /** Where Adrian has the original (a message, an email, a Google review). */
  from?: string;
  /** A stand-in until real words arrive. */
  sample?: true;
}

export const KIND_WORDS: KindWords[] = [
  // Real words. Brett Jordaan and Dr Shiv Dawson wrote these for Adrian to use
  // (WhatsApp, 7 December 2024); Adrian shared them for the site on 18 December 2026.
  {
    id: 'brett-shiv-2024',
    kind: 'working',
    door: 'personal',
    words: 'The creative process with Adrian was both exciting and free-flowing. He patiently supported us through the process of designing a piece that speaks to the soul and imbues a sense of the Divine. The end result was a work of art of incredible beauty and gravitas. Adrian is a master and we feel very grateful for the gift of his work and time.',
    pull: 'A work of art of incredible beauty and gravitas.',
    name: 'Brett and Shiv',
    place: 'South Africa',
    about: 'Caretakers of several works, and of a piece made for them',
    approved: '2026-12-18',
    from: 'WhatsApp message from Brett Jordaan, 7 December 2024, signed "Brett and Shiv"',
  },
  {
    id: 'shiv-2024',
    kind: 'working',
    door: 'personal',
    words: 'A serendipitous twist of fate introduced us to Adrian. He was open, accommodating and deeply committed to creating a piece that represented our combined family soul expression. He even traveled to a different town to meet with us and invite us to a tea ceremony. With his gentle guidance and intuitive listening, he produced an artwork that feels alluring and captivating.',
    pull: 'He even traveled to a different town to meet with us and invite us to a tea ceremony.',
    name: 'Shiv',
    place: 'South Africa',
    about: 'Caretakers of several works, and of a piece made for them',
    approved: '2026-12-18',
    from: 'WhatsApp message from Dr Shiv Dawson, 7 December 2024. One unfinished sentence ("The process with Adrian who is not only a master but a space holder and wisdom keeper.") left out; "commited" spelled out',
  },
  // Working with him, the Artworks door.
  {
    id: 'sample-working-1',
    kind: 'working',
    door: 'personal',
    words: 'He asked more about our family than about the wall. By the first drawing it already felt like ours.',
    name: 'Mira',
    place: 'Singapore',
    about: 'A piece for a home',
    sample: true,
  },
  {
    id: 'sample-working-2',
    kind: 'working',
    door: 'personal',
    words: 'Every step was clear and nothing was rushed. When it arrived it held more than we had asked for.',
    name: 'Tomás',
    place: 'Lisbon',
    about: 'A piece for a birth',
    sample: true,
  },
  // Working with him, the Installations door.
  {
    id: 'sample-working-3',
    kind: 'working',
    door: 'spaces',
    words: 'He listened to the room before he drew anything. Guests still stop in the doorway.',
    name: 'Hotel owner',
    place: 'Ubud',
    about: 'A lobby installation',
    sample: true,
  },
  {
    id: 'sample-working-4',
    kind: 'working',
    door: 'spaces',
    words: 'Calm to work with and exact with every date. The piece became the heart of the space.',
    name: 'Studio director',
    place: 'Canggu',
    about: 'A ceremony room',
    sample: true,
  },
  // Admiration, often with no work to show.
  {
    id: 'sample-admiration-1',
    kind: 'admiration',
    words: 'I have watched him work for years. Each piece holds more than it shows at first.',
    name: 'Lena',
    place: 'Berlin',
    sample: true,
  },
  {
    id: 'sample-admiration-2',
    kind: 'admiration',
    words: 'We asked for something for one evening. What happened that night, people still talk about.',
    name: 'Kai',
    place: 'Byron Bay',
    about: 'A festival stage, 2019',
    sample: true,
  },
  {
    id: 'sample-admiration-3',
    kind: 'admiration',
    words: 'There is a care in his hands you can feel from across the room.',
    name: 'Ana',
    place: 'Mexico City',
    sample: true,
  },
  // Living with one piece.
  {
    id: 'sample-living-1',
    kind: 'living',
    workId: 'SIG-105',
    words: 'It changes with the morning light. Some days I just sit with it before the house wakes.',
    name: 'Jonas',
    place: 'Copenhagen',
    sample: true,
  },
];

/** How many show in one place, so the words stay few. */
export const KIND_WORDS_LIMIT: Record<KindWordsKind, number> = { working: 2, living: 1, admiration: 3 };

/**
 * The words for one place. Real, approved words come first; samples fill in
 * on the preview only, and only where no real word exists yet.
 */
export function kindWordsFor(
  where: { kind: KindWordsKind; door?: CommissionDoor; workId?: string },
  preview: boolean,
  all: KindWords[] = KIND_WORDS,
): KindWords[] {
  const fits = all.filter(
    (w) =>
      w.kind === where.kind &&
      (where.door === undefined || w.door === where.door) &&
      (where.workId === undefined || w.workId === where.workId),
  );
  const real = fits.filter((w) => !w.sample && Boolean(w.approved));
  const shown = real.length > 0 || !preview ? real : fits.filter((w) => w.sample);
  return shown.slice(0, KIND_WORDS_LIMIT[where.kind]);
}

/** "Mira · Singapore", the signature under the words. */
export function signature(w: Pick<KindWords, 'name' | 'place'>): string {
  return [w.name, w.place].filter(Boolean).join(' · ');
}
