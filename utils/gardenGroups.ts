/**
 * The garden's questions in groups (canon/rulings.md G66). Adrian places
 * groups, or single questions, on a piece at the question table; this file is
 * the garden's copy of what the table holds, taken on 23 December 2026.
 *
 * Every piece asks the dream and the keeper's connection to it. A Universal
 * Language piece adds the three from its own card (G61). The rest are what
 * Adrian placed. A piece with nothing placed yet asks his twelve.
 *
 * Every line is a draft until he says yes to the wording. The time each
 * question sits under on the ring is a first arrangement, not his.
 */

import { askedGardenQuestions, type GardenQuestion, type GardenTime } from './gardenQuestions.ts';
import { pieceQuestions } from './gardenPieceQuestions.ts';

export type GardenGroup = { id: string; name: string; questions: readonly GardenQuestion[] };
/** `items` are "g:<group>" or "q:<question>"; `skip` holds question keys, or "own" for the card's three. */
export type GardenPlacement = { items: readonly string[]; skip: readonly string[] };
/** A question as the ring shows it; `source` names its card or group, when it has one. */
export type RingQuestion = GardenQuestion & { time: GardenTime; source?: string };

export const FROM_CARD = 'From its card';

const ask = (key: string, time: GardenTime, text: string, guide = ''): GardenQuestion => (
  Object.freeze({ key, time, text, guide, placeholder: true })
);

export const GARDEN_GROUPS: readonly GardenGroup[] = Object.freeze([
  {
    id: 'chrysalis',
    name: 'The chrysalis',
    questions: [
      ask('ch-1', 'past', 'What are you ready to stop being?', 'You can thank it before you let it go.'),
      ask('ch-2', 'present', 'What is dissolving in you right now?', 'It can feel like an ending from the inside.'),
      ask('ch-3', 'present', 'What holds you while you change?', 'A person, a place, a practice. The walls of your cocoon.'),
      ask('ch-4', 'future', 'What do you already know about who you are becoming?', 'Even a color or a feeling is enough.'),
      ask('ch-5', 'future', 'What will you do with your wings?'),
    ],
  },
  {
    id: 'imagination',
    name: 'Imagination',
    questions: [
      ask('im-1', 'present', 'What do you see when you close your eyes and let yourself dream?', 'Do not make it sensible yet.'),
      ask('im-2', 'past', 'What picture of your life keeps coming back to you?'),
      ask('im-3', 'future', 'What would you make if no one had ever told you it was impossible?'),
      ask('im-4', 'past', 'What did you love to imagine as a child?', 'Some of it may still be waiting for you.'),
      ask('im-5', 'future', 'What can you imagine for people who are not born yet?'),
    ],
  },
  {
    id: 'seed',
    name: 'Seed, plant, flower',
    questions: [
      ask('se-1', 'future', 'What in you is still a seed under the earth?', 'It does not have to be ready.'),
      ask('se-2', 'past', 'What did a hard time teach you that you now use?'),
      ask('se-3', 'past', 'What gift have you had all along?'),
      ask('se-4', 'present', 'When do you feel something larger moving through you?'),
    ],
  },
  {
    id: 'fire',
    name: 'Feeding the fire',
    questions: [
      ask('fi-1', 'present', 'What do you want to give to the fire?', 'Words, a prayer, a thank you.'),
      ask('fi-2', 'past', 'What are you ready to let burn?'),
      ask('fi-3', 'past', 'What prayer have you carried and never spoken out loud?'),
      ask('fi-4', 'present', 'What keeps you warm when the night is long?'),
      ask('fi-5', 'future', 'What does your fire need from you this year?', 'A fire that is fed grows.'),
    ],
  },
  {
    id: 'round',
    name: 'The round',
    questions: [
      ask('ro-1', 'present', 'Who would you want beside you around the fire?'),
      ask('ro-2', 'present', 'If it were your turn to speak now, what would you say?', 'Everyone is listening, and no one will interrupt.'),
      ask('ro-3', 'future', 'What do you want to be witnessed in?'),
      ask('ro-4', 'past', 'Whose words, spoken in a circle, have stayed with you?'),
      ask('ro-5', 'present', 'What do you hear when everyone goes quiet?'),
    ],
  },
  {
    // No teaching is claimed here: Adrian has still to say what he was taught.
    id: 'deer',
    name: 'Kauyumari, the blue deer',
    questions: [
      ask('de-1', 'past', 'What has been guiding you, even when you could not see it?'),
      ask('de-2', 'past', 'When did you follow a trail without knowing where it led?'),
      ask('de-3', 'present', 'Where does your heart go when you let it lead?'),
      ask('de-6', 'future', 'What words do you want carried to those who came before you?', 'Say them here, and let them travel.'),
      ask('de-7', 'past', 'When did life play a trick on you that turned out to be a gift?'),
      ask('de-5', 'future', 'What have you brought back to share with your people?'),
    ],
  },
  {
    id: 'traditions',
    name: 'The traditions',
    questions: [
      ask('tr-1', 'past', 'What teachings have you been given, and by whom?'),
      ask('tr-2', 'past', 'What do you do the way your elders did it?'),
      ask('tr-3', 'present', 'What ceremony do you keep, large or small?', 'A cup of tea at dawn counts.'),
      ask('tr-4', 'present', 'Who do you want to thank for what you know?'),
      ask('tr-5', 'future', 'What do you want to pass on, and to whom?'),
    ],
  },
  {
    id: 'open',
    name: 'Wide open',
    questions: [
      ask('most-beautiful', 'past', 'What is the most beautiful thing you have ever seen?', 'Close your eyes and go back there. Then say what you see.'),
      ask('childhood-dream', 'past', 'What did you dream of when you were a child?', 'Before anyone told you what was possible.'),
      ask('day-to-keep', 'past', 'If you could keep one day of your life forever, which would it be?', 'Place it here, and it is kept.'),
      ask('most-alive', 'present', 'What makes you feel most alive?', 'The thing that lights you up, however small.'),
      ask('love-to-know', 'present', 'Who do you love, and what do you want them to know?', 'Say it as if they will read it one day. They may.'),
      ask('unsaid-thanks', 'present', 'What are you grateful for that you have never said out loud?', 'A person, a moment, a turn in the road.'),
      ask('nothing-in-the-way', 'future', 'What would you dream if nothing stood in the way?', 'Let it be bigger than you can explain.'),
      ask('one-feeling', 'future', 'If this piece could send one feeling into the world, what would it be?'),
    ],
  },
]);

/** What Adrian has placed at the table, by artwork id. */
export const GARDEN_PLACEMENTS: Readonly<Record<string, GardenPlacement>> = Object.freeze({
  'SIG-112': { items: ['g:chrysalis', 'g:imagination', 'g:deer'], skip: [] },
});

/** Asked on every piece beside the dream, and never taken off (G66). */
export const ALWAYS_ASKED: readonly string[] = Object.freeze(['when-you-look', 'what-you-love']);

/** The questions around one piece, in order, each once. The dream is not here: it leads the garden. */
export function questionsForPiece(
  artId: string,
  cardNumber: number | null | undefined,
  placement: GardenPlacement | undefined = GARDEN_PLACEMENTS[artId],
): RingQuestion[] {
  const twelve = askedGardenQuestions();
  const always = twelve.filter((q) => ALWAYS_ASKED.includes(q.key));
  const others = twelve.filter((q) => !ALWAYS_ASKED.includes(q.key));
  const skip = new Set(placement?.skip ?? []);
  const card: RingQuestion[] = skip.has('own') ? [] : pieceQuestions(cardNumber).map((q) => ({ ...q, time: q.time ?? 'present', source: FROM_CARD }));
  const plain = (q: GardenQuestion): RingQuestion => ({ ...q, time: q.time ?? 'present' });
  // stories ("s:...") share the table but are not questions
  const items = (placement?.items ?? []).filter((item) => /^[gq]:/.test(item));
  if (!items.length) {
    return [...twelve.map(plain), ...card].filter((q) => ALWAYS_ASKED.includes(q.key) || !skip.has(q.key));
  }
  const grouped = GARDEN_GROUPS.flatMap((g) => g.questions.map((q) => ({ group: g.id, q: { ...plain(q), source: g.name } as RingQuestion })));
  const all = [...grouped, ...others.map((q) => ({ group: 'twelve', q: plain(q) }))];
  const placed = items.flatMap((item) => {
    const id = item.slice(2);
    return all.filter((entry) => (item.startsWith('g:') ? entry.group === id : entry.q.key === id)).map((entry) => entry.q);
  });
  const seen = new Set<string>();
  return [...always.map(plain), ...card, ...placed].filter((q) => {
    if (seen.has(q.key) || (skip.has(q.key) && !ALWAYS_ASKED.includes(q.key))) return false;
    seen.add(q.key);
    return true;
  });
}
