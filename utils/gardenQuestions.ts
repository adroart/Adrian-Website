/**
 * The garden's questions, by stable key (canon/rulings.md G13: "The writing is
 * a garden of chosen questions, never a blank page").
 *
 * The questions are Adrian's. Since 19 December 2026 they are drawn from
 * his own words (each names where), grouped in his three times, and
 * components/collector/copy.ts (COPY.garden.questions) carries the dream's
 * prompt first and then these, in the same order; a test keeps the two in
 * step. When Adrian changes them:
 *
 *   - change `text` freely. Answers already placed keep the question exactly
 *     as it was asked (collector_garden_answers.question_text), so nothing
 *     placed is ever re-labelled under a question its writer never saw.
 *   - add a new key for a new question. Never reuse a retired key for a
 *     different question; mark it `retired: true` instead, so old answers
 *     still resolve and the garden stops offering it.
 *
 * Pure and dependency free: the server (functions/api/_lib/collectorGarden.js)
 * validates against this list and takes the question text from here, so a
 * client can never place an answer under words the garden did not ask.
 */

export type GardenTime = 'past' | 'present' | 'future';

export type GardenQuestion = {
  key: string;
  text: string;
  /** true until Adrian says yes to the wording himself */
  placeholder: boolean;
  /** true once the garden no longer asks it; old answers still resolve */
  retired?: boolean;
  /**
   * false when the answer stays with the piece and never shows on the public
   * wall or dream board. Adrian, 13:03 16 December 2026, of the board: "I
   * don't think where it hangs will be in there" (a home detail, canon G48).
   */
  onWall?: boolean;
  /**
   * Which of his three times the question belongs to: "honoring of the past,
   * living in the present and creating for the future" (Adrian, 9 September
   * 2025). The garden groups its prompts under them.
   */
  time?: GardenTime;
  /** A little guidance on how to answer it (wording record section 6, "A question, opened"). */
  guide?: string;
  /** Where the question comes from in his own words, for whoever edits it next. */
  from?: string;
};

/** The caretaker's own question: "Ask it something of your own". */
export const OWN_QUESTION_KEY = 'own';
export const OWN_QUESTION_MAX = 300;

/** His three times, as the garden names its groups. */
export const GARDEN_TIMES: readonly { time: GardenTime; label: string }[] = Object.freeze([
  { time: 'past', label: 'Honoring the past' },
  { time: 'present', label: 'Living in the present' },
  { time: 'future', label: 'Creating for the future' },
]);

/*
 * The questions, 19 December 2026, drawn from Adrian's own words (he said the
 * eight placeholders "are not aligned with the vision or what I previously
 * wrote"). Each one names where it comes from. They stay marked as drafts
 * until he says yes to the wording.
 *
 * Kept keys carry the same question, reworded (brought-home, living-through,
 * would-tell-them). The other first placeholders are retired, never reused:
 * where it hangs is a home detail he kept off the wall, who holds it after
 * you belongs to the passing, and the rest were never his.
 */
export const GARDEN_QUESTIONS: readonly GardenQuestion[] = Object.freeze([
  // Honoring the past
  {
    key: 'brought-home',
    text: 'Why did you bring it into your life?',
    time: 'past',
    guide: 'Perhaps it was beauty. Or the story. Or just a feeling beyond words.',
    from: '"why you\'ve chosen to bring this piece into your life" (9 August 2026); the guide is his locked "You felt the pull"',
    placeholder: true,
  },
  {
    key: 'living-through',
    text: 'What were you living through when it came to you?',
    time: 'past',
    guide: 'The season of your life it arrived in. It will carry that season with it.',
    from: 'the first placeholder, kept; the past in his "honoring the past"',
    placeholder: true,
  },
  {
    key: 'breath-away',
    text: 'When has something taken your breath away?',
    time: 'past',
    guide: 'A place, a person, a work of art. The moment you felt part of something much larger.',
    from: 'the Starry Night, his story of the grid (23 June 2026); the Atlas story asks it',
    placeholder: true,
  },
  {
    key: 'came-before',
    text: 'Who came before you, and what did they pass on?',
    time: 'past',
    guide: 'The people and the stories you carry. Honor them here.',
    from: '"the history of those who have came before us, who have passed on the stories" (9 September 2025)',
    placeholder: true,
  },
  // Living in the present
  {
    key: 'whole-intention',
    text: 'What are you putting your whole intention into?',
    time: 'present',
    guide: 'Like cedar given to the fire: say it plainly, so it is witnessed.',
    from: 'cedar into the fire (23 June 2026); the Atlas story asks it',
    placeholder: true,
  },
  {
    key: 'what-you-love',
    text: 'What do you love, and how did it come into your life?',
    time: 'present',
    guide: 'Meaning is made by putting love into something. Name what you put yours into.',
    from: '"Meaning is created by putting love into something" (9 August 2026); the Atlas story asks it',
    placeholder: true,
  },
  {
    key: 'when-you-look',
    text: 'What do you feel when you look at it?',
    time: 'present',
    guide: 'Every time you see it, you feel what it holds. Say what it holds for you.',
    from: '"What do you feel and appreciate art" (his Art creation form); "Every time you see the art, you will feel everything that it holds" (9 August 2026)',
    placeholder: true,
  },
  {
    key: 'dream-growing',
    text: 'How is your dream growing?',
    time: 'present',
    guide: 'Progress, a thought, an inspiration. Little things that belong to your dream, whenever something comes up.',
    from: '"every time they have progress... thoughts, inspirations, kind of amendments to the dream" (24 June 2026)',
    placeholder: true,
  },
  // Creating for the future
  {
    key: 'dream-family',
    text: 'What is your dream for your family?',
    time: 'future',
    guide: 'For the people closest to you, and the ones not yet born.',
    from: 'his Art Legacy note "Dreams for your family" (9 February 2025); the circles of a dream (18 December 2026)',
    placeholder: true,
  },
  {
    key: 'dream-community',
    text: 'What is your dream for your community?',
    time: 'future',
    guide: 'The people around you, and what you hope to grow together.',
    from: 'his Art Legacy note "Dreams for society"; "someone has a dream of growing a community together" (24 June 2026)',
    placeholder: true,
  },
  {
    key: 'dream-planet',
    text: 'What is your dream for the planet?',
    time: 'future',
    guide: 'Together our dreams shape our reality.',
    from: '"for ourselves... our family and our friends... our community, and then the entirety of the planet" (23 June 2026); "Together our dreams shape. Our reality." (18 July 2026)',
    placeholder: true,
  },
  {
    key: 'would-tell-them',
    text: 'What wisdom would you leave for the ones who come after?',
    time: 'future',
    guide: 'Hundreds of years from now, someone will care for this piece. What should they know?',
    from: 'his Art Legacy note "Wisdom for future generations"; his locked "It carries on"',
    placeholder: true,
  },
  // Retired 19 December 2026: never reused, old answers still resolve.
  { key: 'where-it-hangs', text: 'Where it hangs', placeholder: true, onWall: false, retired: true },
  { key: 'holds-it-after', text: 'Who holds it after you', placeholder: true, retired: true },
  { key: 'day-in-this-house', text: 'A day in this house', placeholder: true, retired: true },
  { key: 'what-it-has-seen', text: 'What it has seen', placeholder: true, retired: true },
  { key: 'hope-it-outlives', text: 'What you hope it outlives', placeholder: true, retired: true },
].map((question) => Object.freeze(question as GardenQuestion)));

/**
 * The dream: not one of the questions. It leads the piece's page, placing it
 * is the choice to show it, and it opens again once a year near the birthday
 * (canon/rulings.md G16). Adrian, 9 August 2026: "the main dream, that should
 * be what guests want to read when they first go in there".
 */
export const DREAM_PROMPT = Object.freeze({
  text: 'What dream will it hold for you?',
  guide: 'This is a time to put real meaning in, put yourself out there, and anchor it inside of yourself.',
  from: '"This is a time to put real meaning and put yourself out there and anchor it inside of yourself." (24 June 2026)',
  placeholder: true,
});

/** Question texts whose answers never show on the public wall or board. */
export const OFF_WALL_QUESTIONS: ReadonlySet<string> = new Set(
  GARDEN_QUESTIONS.filter((question) => question.onWall === false).map((question) => question.text),
);

/** The questions the garden offers today, in order. */
export function askedGardenQuestions(): GardenQuestion[] {
  return GARDEN_QUESTIONS.filter((question) => !question.retired);
}

export function gardenQuestionByKey(key: unknown): GardenQuestion | null {
  if (typeof key !== 'string') return null;
  return GARDEN_QUESTIONS.find((question) => question.key === key) ?? null;
}

/**
 * The question an answer is placed under, as the server will store it.
 * A listed, still asked key takes its text from the list; 'own' takes the
 * caretaker's own words, trimmed. Anything else is null.
 */
export function resolveGardenQuestion(
  key: unknown,
  ownText?: unknown,
): { key: string; text: string } | null {
  if (key === OWN_QUESTION_KEY) {
    if (typeof ownText !== 'string') return null;
    const text = ownText.trim();
    if (!text || text.length > OWN_QUESTION_MAX) return null;
    return { key: OWN_QUESTION_KEY, text };
  }
  const question = gardenQuestionByKey(key);
  if (!question || question.retired) return null;
  return { key: question.key, text: question.text };
}

/**
 * How many distinct questions a set of placed answers has answered. This is
 * what the garden adds to a light's feeding (utils/resonantGrid.ts): every
 * question answered warms the light once, so answering the same question ten
 * times, or writing more words, adds nothing ("a definition that cannot be
 * farmed", canon/rulings.md G5). A caretaker's own questions count together
 * as one, for the same reason.
 */
export function distinctQuestionsAnswered(keys: Iterable<string>): number {
  const seen = new Set<string>();
  for (const key of keys) {
    if (typeof key === 'string' && key) seen.add(key);
  }
  return seen.size;
}

/**
 * The garden's own words that version 2 shows beside the questions, copied
 * verbatim from components/collector/copy.ts (COPY.garden, locked wording) so
 * version 2 stays out of the collector house. A test keeps them identical:
 * change them there, never here.
 */
export const GARDEN_WORDS = Object.freeze({
  title: 'Add to your piece',
  note: 'Nothing here is required, and nothing expires. One now, five next month, the rest across years.',
  own: 'Ask it something of your own',
  tierShineTitle: 'Let it shine',
  tierShineBody: 'Anyone who meets the piece reads it, as words with no name. Once it shines it stays shining, always.',
  tierKeepTitle: 'Keep it with the piece',
  tierKeepBody: 'It travels with the piece and only whoever holds it can open it. They may choose to let it shine one day.',
  tierSealTitle: 'Seal it',
  tierSealBody: 'Nobody opens it again. Not the next caretaker, not your family, not ever. The piece still holds it.',
  tierSealWriterNote: 'You can always open your own. You can let it shine one day. Once it shines, it stays.',
  answerHint: 'However much or little you want. You can come back to it.',
  heirsOnTitle: 'The ones who come after may share this',
  heirsOnNote: 'On, unless you turn it off for this one thing.',
  heirsOffTitle: 'This one goes no further than you',
  heirsOffNote: 'Off. It stays with the piece, unopened by anyone after you.',
  place: 'Place it',
  change: 'Change it',
});

