/**
 * The garden's questions, by stable key (canon/rulings.md G13: "The writing is
 * a garden of chosen questions, never a blank page").
 *
 * The questions are Adrian's to write. The eight below are the placeholders
 * from components/collector/copy.ts (COPY.garden.questions), in the same
 * order, and a test keeps the two in step. When Adrian writes his questions:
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

export type GardenQuestion = {
  key: string;
  text: string;
  /** true until Adrian writes the question himself */
  placeholder: boolean;
  /** true once the garden no longer asks it; old answers still resolve */
  retired?: boolean;
  /**
   * false when the answer stays with the piece and never shows on the public
   * wall or dream board. Adrian, 13:03 16 December 2026, of the board: "I
   * don't think where it hangs will be in there" (a home detail, canon G48).
   */
  onWall?: boolean;
};

/** The caretaker's own question: "Ask it something of your own". */
export const OWN_QUESTION_KEY = 'own';
export const OWN_QUESTION_MAX = 300;

export const GARDEN_QUESTIONS: readonly GardenQuestion[] = Object.freeze([
  { key: 'brought-home', text: 'Why you brought it home', placeholder: true },
  { key: 'where-it-hangs', text: 'Where it hangs', placeholder: true, onWall: false },
  { key: 'living-through', text: 'What you were living through', placeholder: true },
  { key: 'holds-it-after', text: 'Who holds it after you', placeholder: true },
  { key: 'day-in-this-house', text: 'A day in this house', placeholder: true },
  { key: 'would-tell-them', text: 'What you would tell them', placeholder: true },
  { key: 'what-it-has-seen', text: 'What it has seen', placeholder: true },
  { key: 'hope-it-outlives', text: 'What you hope it outlives', placeholder: true },
].map((question) => Object.freeze(question)));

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

/**
 * The review page's own lines, as the caretaker's phone garden drafted them
 * (components/collector/gardenReview.tsx). They are drafts, not Adrian's locked
 * words yet; kept identical so both gardens say the same thing.
 */
export const GARDEN_REVIEW_WORDS = Object.freeze({
  head: 'Read it back',
  warn: 'Placing it sets these words into the record, and the record keeps them.',
  honesty: 'The way placed words open again for changing is still being decided.',
  commit: 'Place it, truly',
});
