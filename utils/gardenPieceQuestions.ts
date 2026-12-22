/**
 * The garden's questions beyond the twelve (canon/rulings.md G61).
 *
 * Adrian, 22 December 2026: "you can have generic questions that are really
 * inspiring then ones that feed the energy of this specific piece or the
 * intention or we ask a question why they bought it or why they brought it
 * into their life and they can ask questions based on that too and they can
 * make their own."
 *
 *   1. For every piece      utils/gardenQuestions.ts, plus MORE_QUESTIONS here
 *   2. For this piece       PIECE_QUESTIONS, three for each Universal Language number
 *   3. Why it came to you   WHY_DOORS, follow-ups to the 'brought-home' question
 *   4. Their own            OWN_STARTERS, to begin a question of their own
 *
 * The piece questions are grown from the piece's card on Mandala Codes and the
 * picture its I Ching hexagram carries (adroart/mandalacodes, oracle/cards/NN.md).
 * The comment above each names the card, the hexagram and the gift. The card's
 * prose stays there; the lines here are written for the garden.
 *
 * Every line is a DRAFT until Adrian says yes. He reads them in his wording
 * document, tab "The garden's questions".
 *
 * Keys are permanent: change the words freely, never reuse a key for a
 * different question. Pure and dependency free, like gardenQuestions.ts.
 */
import type { GardenQuestion, GardenTime } from './gardenQuestions';

/** An ask is a heading on a phone; a guide is one quiet line under it. */
export const ASK_MAX = 80;
export const GUIDE_MAX = 140;

const TIMES: readonly GardenTime[] = ['past', 'present', 'future'];

type PieceLines = {
  /** What the piece carries, in one line: the guide under all three questions. */
  holds: string;
  past: string;
  present: string;
  future: string;
};

const PIECE_LINES: Readonly<Record<number, PieceLines>> = Object.freeze({
  // Earth's Breath · The Creative · Freshness
  1: {
    holds: 'Everything begins with one breath, and it is always beginning again.',
    past: 'What have you made that could only have come from you?',
    present: 'What is asking to be made through you now?',
    future: 'What would you love to set in motion that carries on without you?',
  },
  // Beyond the Shell · The Receptive · Orientation
  2: {
    holds: 'The earth lies open under everything, and carries it all.',
    past: 'When did life bring you something better than what you had planned?',
    present: 'What are you learning to trust?',
    future: 'What do you want to be open enough to receive?',
  },
  // Messengers of the Infinite · Difficulty at the Beginning · Innovation
  3: {
    holds: 'Every new thing is tangled at first, and full of life.',
    past: 'What began in chaos and became something you love?',
    present: 'What are you playing with before you know what it will become?',
    future: 'What do you hope grows from the seed you are planting now?',
  },
  // Veils of Knowledge · Youthful Folly · Understanding
  4: {
    holds: 'A spring comes out at the foot of the mountain and finds its own way.',
    past: 'Who or what taught you something you could never have learned alone?',
    present: 'What are you happily a beginner at?',
    future: 'What question would you love to spend your life with?',
  },
  // The Space Between Time · Waiting · Patience
  5: {
    holds: 'The clouds gather, and the rain comes in its own time.',
    past: 'What was worth every bit of the wait?',
    present: 'What are you trusting to arrive in its own time?',
    future: 'What do you want to be ready for when its time comes?',
  },
  // Harmonious Mirage · Conflict · Diplomacy
  6: {
    holds: 'Peace begins the moment someone lowers their guard.',
    past: 'When did a hard conversation bring you closer to someone?',
    present: 'Where are you ready to let your guard down?',
    future: 'What peace do you hope to live to see?',
  },
  // Essential Nexus · The Army · Guidance
  7: {
    holds: 'Water gathers under the ground long before it rises as a spring.',
    past: 'Who guided you without ever taking over?',
    present: 'Who are you quietly helping to find their own way?',
    future: 'What would you love to see people move toward together?',
  },
  // Odyssey of Freedom · Holding Together · Style
  8: {
    holds: 'Water rests on the earth, and the two belong to each other.',
    past: 'Where did you first feel free to be yourself?',
    present: 'Who knows you as you really are?',
    future: 'What would you do with even more freedom to be yourself?',
  },
  // Ease in This · Small Taming · Determination
  9: {
    holds: 'A soft wind, day after day, moves the whole sky.',
    past: 'What small step turned out to change everything?',
    present: 'What small thing do you do every day with love?',
    future: "Where do you want today's small steps to lead?",
  },
  // Internal Treasure · Treading · Naturalness
  10: {
    holds: 'Walk lightly, and you are at home anywhere.',
    past: 'When did you stop trying to be someone and simply enjoy being you?',
    present: 'When do you feel most at home in your own skin?',
    future: 'What would you love to do with no one to impress?',
  },
  // Sol Star · Peace · Idealism
  11: {
    holds: 'Heaven and earth meet, and everything between them grows.',
    past: 'What dream has lit your way for as long as you can remember?',
    present: 'What are you living toward?',
    future: 'If your dream came true, who else would it light up?',
  },
  // Petals of Freedom · Standstill · Discrimination
  12: {
    holds: 'The heart opens one petal at a time.',
    past: 'What love did you know was real from the start?',
    present: 'What is opening in your heart?',
    future: 'Who do you want to let all the way in?',
  },
  // Universal Crest · Fellowship · Discernment
  13: {
    holds: 'Fire rises toward heaven, and people gather around its light.',
    past: 'Which stranger became one of your people?',
    present: 'What does your own life teach you when you listen to it?',
    future: 'What could people do together if they truly listened to each other?',
  },
  // Ancestors Bloom · Great Possession · Competence
  14: {
    holds: 'The gifts of everyone before you come into flower in you.',
    past: 'What gift was handed down to you by those who came before?',
    present: 'What work do you love so much that you forget the time?',
    future: 'What do you want your abundance to feed?',
  },
  // Ordinary Valiance · Modesty · Magnetism
  15: {
    holds: 'There is a mountain inside the earth, and it has no need to be seen.',
    past: 'What quiet act of courage has stayed with you?',
    present: 'What in your ordinary day is secretly beautiful?',
    future: 'What good would you love to do without anyone knowing it was you?',
  },
  // Grand Rising · Enthusiasm · Versatility
  16: {
    holds: 'Thunder comes up out of the earth, and everything wants to dance.',
    past: 'What have you loved enough to practice for years?',
    present: 'What makes you glad to get up in the morning?',
    future: 'What will you begin before you feel ready?',
  },
  // Pearl of Christos · Following · Far-Sightedness
  17: {
    holds: 'Go gladly, and others come gladly with you.',
    past: 'Who was worth following, and where did they lead you?',
    present: 'What can you see coming that others do not see yet?',
    future: 'What do you hope will be true in twenty years?',
  },
  // Liberation of the Greater · Work on the Decayed · Integrity
  18: {
    holds: 'What was spoiled can be made whole again, with patience and love.',
    past: 'What came down to you through your family that you have begun to heal?',
    present: 'What are you mending, one small piece at a time?',
    future: 'What do you want to hand on in better shape than you found it?',
  },
  // Solection · Approach · Sensitivity
  19: {
    holds: 'Spring comes a little closer every day.',
    past: 'Who felt what you needed before you said a word?',
    present: 'Who needs your tenderness now? It may be you.',
    future: 'What good thing can you feel on its way?',
  },
  // Emerging as the Code · Contemplation · Self-Assurance
  20: {
    holds: 'The wind moves over the earth and touches all of it.',
    past: 'What moment were you so present for that you can still feel it?',
    present: 'What small thing is worth stopping for today?',
    future: 'What would you choose from a calm and clear heart?',
  },
  // Beyond Binary · Biting Through · Authority
  21: {
    holds: 'Thunder and lightning meet, and what was stuck comes free.',
    past: 'When did you speak up for what was right?',
    present: 'What do you hold firmly, and what are you ready to let go?',
    future: 'What would you do with power, if it were there only to serve?',
  },
  // Treasure of the Way · Grace · Graciousness
  22: {
    holds: 'Firelight at the foot of the mountain makes everything near it beautiful.',
    past: 'Who showed you what grace looks like?',
    present: 'What feeling is moving through you, and what beauty is in it?',
    future: 'How do you want people to feel when they leave your company?',
  },
  // Beneath the Surface · Splitting Apart · Simplicity
  23: {
    holds: 'When everything added falls away, what matters is still there.',
    past: 'What did you let go of that made your life lighter?',
    present: 'Beneath everything, what matters most to you?',
    future: 'If your life became simpler, what would you make room for?',
  },
  // Frequency Flutter · Return · Invention
  24: {
    holds: 'After the longest night, the light turns and comes back.',
    past: 'What have you come back to again and again?',
    present: 'What comes to you when everything goes quiet?',
    future: 'What do you want to return to, and meet as if for the first time?',
  },
  // The Mysteries Play · Innocence · Acceptance
  25: {
    holds: 'Thunder rolls under heaven, and everything alive remembers what it is.',
    past: 'When did an unplanned day turn into one of your best?',
    present: 'What do you love with nothing to gain from it?',
    future: 'What would the world be like if everyone felt they belonged?',
  },
  // Lighter Than a Feather · Great Taming · Artfulness
  26: {
    holds: 'Heaven rests inside the mountain, gathering its strength.',
    past: 'What kindness did someone do for you and never mention?',
    present: 'What are you gathering your strength for?',
    future: 'What good do you want to do with everything you have gathered?',
  },
  // Inner Majesty · Nourishment · Altruism
  27: {
    holds: 'What is fed with love goes on to feed others.',
    past: 'Whose care made you who you are?',
    present: 'What nourishes you, body and soul?',
    future: 'Who or what do you want to help grow?',
  },
  // Becoming the Mystery · Great Preponderance · Totality
  28: {
    holds: 'The water has risen over the trees, and the trees still stand.',
    past: 'When did you walk into a fear and come out more alive?',
    present: 'What matters enough to give it everything?',
    future: 'What are you building that you cannot see the whole of yet?',
  },
  // All In · The Abysmal Water · Commitment
  29: {
    holds: 'Water fills every hollow it meets, and keeps flowing.',
    past: 'What yes changed the course of your life?',
    present: 'What are you all in for?',
    future: 'What do you want to stay with until the very end?',
  },
  // Sparking the Blaze · The Clinging Fire · Lightness
  30: {
    holds: 'A fire lives by what it holds on to.',
    past: 'Who or what first lit the fire in you?',
    present: 'What sets you ablaze?',
    future: 'Where do you want your warmth to spread?',
  },
  // Theater of Truth · Influence · Leadership
  31: {
    holds: 'A lake rests on the mountain, and all who are thirsty come.',
    past: 'What words, said at the right moment, have stayed with you?',
    present: 'What is true for you that you have not said out loud yet?',
    future: 'If everyone could hear you for one minute, what would you say?',
  },
  // Art of Living · Duration · Preservation
  32: {
    holds: 'Thunder and wind keep changing, and they have always been together.',
    past: 'What has lasted in your life, and what kept it alive?',
    present: 'What are you taking your time with, and enjoying?',
    future: 'What would you love to still be here in a hundred years?',
  },
  // Echos of Time · Retreat · Mindfulness
  33: {
    holds: 'The mountain is still, and the sky is wide around it.',
    past: 'What memory do you love to go back to?',
    present: 'Where do you go to hear yourself again?',
    future: 'What story from your life do you hope will lift someone else?',
  },
  // Sublime Power · Great Power · Strength
  34: {
    holds: 'Thunder high in the sky, strong without trying.',
    past: 'When did you discover you were stronger than you knew?',
    present: 'What brings out all of your strength with no effort at all?',
    future: 'What is worth all the strength you have?',
  },
  // Navigational Star · Progress · Adventure
  35: {
    holds: 'The sun comes up over the earth, and the whole day is open.',
    past: 'What adventure made you who you are?',
    present: 'What have you found close to home that still surprises you?',
    future: 'Where is your star leading you?',
  },
  // Crystal Creation · Darkening of the Light · Humanity
  36: {
    holds: 'The light goes into the earth for a while, and it keeps shining there.',
    past: 'What carried you through a dark time?',
    present: 'What keeps your heart open?',
    future: 'What do you want your light to do for someone in their darkest hour?',
  },
  // Journey Home · The Family · Equality
  37: {
    holds: 'The warmth of a home begins at its fire and travels outward.',
    past: 'What did home smell, sound and taste like when you were small?',
    present: 'Who are your people, by blood or by heart?',
    future: 'What do you want everyone who comes through your door to feel?',
  },
  // Inner Light Symphony · Opposition · Perseverance
  38: {
    holds: 'Fire rises, water settles, and the world needs both.',
    past: 'What did you stay with until it grew into something?',
    present: 'What is worth your courage?',
    future: 'What does your heart want so much that you will stay with it?',
  },
  // Nobel Spark · Obstruction · Dynamism
  39: {
    holds: 'Water meets the mountain, and finds another way.',
    past: 'What once stood in your way and ended up showing you the path?',
    present: 'What wakes the child in you?',
    future: 'What do you want to spark in other people?',
  },
  // Eternal Wellspring · Deliverance · Resolve
  40: {
    holds: 'The storm breaks, the rain falls, and everything breathes out.',
    past: 'What weight did you set down, and how did it feel?',
    present: 'What work fills you instead of emptying you?',
    future: 'What are you here to do?',
  },
  // Beginning and the End · Decrease · Anticipation
  41: {
    holds: 'The lake gives up its water, and the mountain turns green.',
    past: 'What ending made room for something new?',
    present: 'What are you longing for?',
    future: 'What is the first small step toward the life you can picture?',
  },
  // Moving to Perfection · Increase · Detachment
  42: {
    holds: 'Wind and thunder lift each other.',
    past: 'What did you finish that you are proud of?',
    present: 'What in your life deserves a celebration right now?',
    future: 'What do you want to see through until it is ripe?',
  },
  // Cipher of Knowledge · Breakthrough · Insight
  43: {
    holds: 'The lake has risen into the sky, and the rain is about to fall.',
    past: 'What sudden knowing changed your direction?',
    present: 'What do you know to be true and cannot explain?',
    future: 'What are you ready to hear?',
  },
  // Sophia's Orchestra · Coming to Meet · Teamwork
  44: {
    holds: 'The wind moves under the whole sky and meets everyone.',
    past: 'Whom did you recognize the moment you met?',
    present: 'What part do you play, and who makes the music with you?',
    future: 'What could you create with the right people beside you?',
  },
  // Tribal Tapestry · Gathering Together · Synergy
  45: {
    holds: 'Every stream finds the lake.',
    past: 'What gathering do you still carry with you?',
    present: 'What thread do you bring to the people around you?',
    future: 'What would you love to bring people together for?',
  },
  // Fountain of Light · Pushing Upward · Delight
  46: {
    holds: 'A tree grows up through the earth, a little every day, toward the light.',
    past: 'When were you in exactly the right place at the right time?',
    present: 'What makes you glad to be alive in a body?',
    future: 'What joy do you want more of in the years ahead?',
  },
  // Garden of Alchemy · Oppression · Transmutation
  47: {
    holds: 'Under pressure, one thing slowly becomes another.',
    past: 'What hard time made you more than you were?',
    present: 'What hope have you kept alive?',
    future: 'What do you want to turn into gold?',
  },
  // Doorways of the Unknown · The Well · Resourcefulness
  48: {
    holds: 'The town may move, but the well stays, and whoever comes can drink.',
    past: 'When were you asked for more than you had, and found it anyway?',
    present: 'What are you being asked for now that you do not yet know how to give?',
    future: 'What do you hope people will find when they draw from you?',
  },
  // Union in the Ashes · Revolution · Revolution
  49: {
    holds: 'What is no longer true burns away, and something truer is born.',
    past: 'What did you have to let burn away to become who you are?',
    present: 'What is ready to change in your life?',
    future: 'What new life do you see rising from the ashes?',
  },
  // Melt Into Perfection · The Cauldron · Equilibrium
  50: {
    holds: 'Raw things go into the pot, and a meal for everyone comes out.',
    past: 'What meal, shared with whom, will you never forget?',
    present: 'What brings you back into balance?',
    future: 'What are you slowly cooking that will one day feed others?',
  },
  // Unshakable Arrival · The Arousing Thunder · Initiative
  51: {
    holds: 'The thunder passes, and you are still here, laughing.',
    past: 'What shook your life and woke you up?',
    present: 'Where are you brave enough to go first?',
    future: 'What step would you take if you trusted your own courage?',
  },
  // Timeless Blossom · Keeping Still Mountain · Restraint
  52: {
    holds: 'The mountain rests, and the blossom is already forming.',
    past: 'When did resting show you the way forward?',
    present: 'Where do you feel completely still?',
    future: 'What is quietly forming in you, not yet ready to bloom?',
  },
  // Creation Oscillation · Development · Expansion
  53: {
    holds: 'A tree on the mountain grows slowly, and can be seen from far away.',
    past: 'What took years to grow, and was worth each one?',
    present: 'What new beginning has your whole yes?',
    future: 'What are you planting that others may carry on?',
  },
  // Everlasting Bounty · The Marrying Maiden · Aspiration
  54: {
    holds: 'Thunder stirs the lake, and the whole lake answers.',
    past: 'How far have you come from where you started?',
    present: 'What are you rising toward?',
    future: 'As you rise, who do you want to bring with you?',
  },
  // Untouched Perfection · Abundance · Freedom
  55: {
    holds: 'The sun stands at noon and gives its light to everyone.',
    past: 'When did your life feel completely full?',
    present: 'What in you has nothing ever been able to touch?',
    future: 'What will you give away while the sun is high?',
  },
  // Infinite Journey · The Wanderer · Enrichment
  56: {
    holds: 'The fire on the mountain moves on, and lights each place for a while.',
    past: 'What place far from home changed you?',
    present: 'What ordinary thing fills you with wonder?',
    future: 'What do you still want to taste, see or feel in this life?',
  },
  // Flight of the Tao · The Gentle Wind · Intuition
  57: {
    holds: 'The wind goes in gently, and it reaches everywhere.',
    past: 'When did you follow a quiet feeling and find it was right?',
    present: 'What is the quiet voice in you saying?',
    future: 'Where would you go if you trusted your own knowing?',
  },
  // Rhythm of Life · The Joyous Lake · Vitality
  58: {
    holds: 'Two lakes lie side by side, each keeping the other full.',
    past: 'Who have you laughed with the hardest?',
    present: 'What gives you joy for no reason at all?',
    future: 'How far do you want your joy to travel?',
  },
  // Mystics Treasures · Dispersion · Intimacy
  59: {
    holds: 'Warm wind crosses the water, and the ice lets go.',
    past: 'Who was the first person you let truly know you?',
    present: 'What would you love someone to know about you?',
    future: 'What kind of closeness do you dream of?',
  },
  // Woven Light · Limitation · Realism
  60: {
    holds: 'The shore is what lets the lake be a lake.',
    past: 'What limit turned out to be a gift?',
    present: 'What idea are you giving a shape to?',
    future: 'What dream are you ready to give a place in the world?',
  },
  // Celestial Remembrance · Inner Truth · Inspiration
  61: {
    holds: 'Wind moves over the lake, and its ripples show what cannot be seen.',
    past: 'When did something feel less like learning and more like remembering?',
    present: 'What mystery do you love to wonder about?',
    future: 'What do you want your hands to bring into the world?',
  },
  // Voice of Nature · Small Preponderance · Precision
  62: {
    holds: 'A small bird carries its message by staying close to the earth.',
    past: 'What small thing, done with great care, has stayed with you?',
    present: 'What does nature tell you when you listen?',
    future: 'If you could leave only a few words, what would they be?',
  },
  // Adornments of Time · After Completion · Inquiry
  63: {
    holds: 'The crossing is made, and there is time to look back at the water.',
    past: 'What long crossing have you made?',
    present: 'What are you endlessly curious about?',
    future: 'What truth do you hope to find in this life?',
  },
  // Communion · Before Completion · Imagination
  64: {
    holds: 'The far shore is close, and the story is still open.',
    past: 'What pain have you turned into something beautiful?',
    present: 'What do you see in your imagination that does not exist yet?',
    future: 'If your life is a work of art, what comes next?',
  },
});

/** The three questions only this Universal Language piece asks, or none. */
export function pieceQuestions(number: number | null | undefined): GardenQuestion[] {
  const lines = number ? PIECE_LINES[number] : undefined;
  if (!lines) return [];
  return TIMES.map((time) => ({
    key: `ul${number}-${time}`,
    text: lines[time],
    time,
    guide: lines.holds,
    from: `card ${number} on Mandala Codes and its I Ching hexagram`,
    placeholder: true,
  }));
}

/** More questions for every piece, offered to Adrian beside his twelve. */
export const MORE_QUESTIONS: readonly GardenQuestion[] = Object.freeze([
  {
    key: 'most-beautiful',
    text: 'What is the most beautiful thing you have ever seen?',
    time: 'past',
    guide: 'Close your eyes and go back there. Then say what you see.',
    placeholder: true,
  },
  {
    key: 'childhood-dream',
    text: 'What did you dream of when you were a child?',
    time: 'past',
    guide: 'Before anyone told you what was possible.',
    placeholder: true,
  },
  {
    key: 'day-to-keep',
    text: 'If you could keep one day of your life forever, which would it be?',
    time: 'past',
    guide: 'Place it here, and it is kept.',
    placeholder: true,
  },
  {
    key: 'most-alive',
    text: 'What makes you feel most alive?',
    time: 'present',
    guide: 'The thing that lights you up, however small.',
    placeholder: true,
  },
  {
    key: 'love-to-know',
    text: 'Who do you love, and what do you want them to know?',
    time: 'present',
    guide: 'Say it as if they will read it one day. They may.',
    placeholder: true,
  },
  {
    key: 'unsaid-thanks',
    text: 'What are you grateful for that you have never said out loud?',
    time: 'present',
    guide: 'A person, a moment, a turn in the road.',
    placeholder: true,
  },
  {
    key: 'nothing-in-the-way',
    text: 'What would you dream if nothing stood in the way?',
    time: 'future',
    guide: 'Let it be bigger than you can explain.',
    placeholder: true,
  },
  {
    key: 'one-feeling',
    text: 'If this piece could send one feeling into the world, what would it be?',
    time: 'future',
    guide: 'Whoever stands in front of it, wherever it goes.',
    placeholder: true,
  },
].map((question) => Object.freeze(question as GardenQuestion)));

/** The question the follow-ups grow from (utils/gardenQuestions.ts). */
export const WHY_KEY = 'brought-home';

export type WhyDoor = {
  key: string;
  /** What the caretaker touches: "It was ..." */
  label: string;
  /** true when it only makes sense for a piece with a card */
  cardOnly?: boolean;
  questions: readonly GardenQuestion[];
};

const door = (
  key: string,
  label: string,
  asks: readonly [string, string],
  cardOnly = false,
): WhyDoor => Object.freeze({
  key,
  label,
  ...(cardOnly ? { cardOnly } : {}),
  questions: Object.freeze(asks.map((text, index) => Object.freeze({
    key: `why-${key}-${index + 1}`,
    text,
    placeholder: true,
  }))),
});

/**
 * "Why did you bring it into your life?" The caretaker touches what is true,
 * and two questions open from it. The first three are the reasons in his
 * locked "You felt the pull": beauty, the story, a feeling beyond words.
 */
export const WHY_DOORS: readonly WhyDoor[] = Object.freeze([
  door('beauty', 'It was the beauty', [
    'What did you see in it first?',
    'What kind of beauty stops you in your tracks?',
  ]),
  door('story', 'It was the story', [
    'Which part of its story felt like yours?',
    'What chapter of your own life does it belong to?',
  ]),
  door('feeling', 'A feeling beyond words', [
    'Where in your body did you feel it?',
    'When else in your life have you felt that same pull?',
  ]),
  door('moment', 'It marks a moment', [
    'What was beginning, or ending, when it came to you?',
    'What do you want to remember about that time whenever you pass it?',
  ]),
  door('gift', 'Someone gave it to me', [
    'Who gave it to you, and what do you think they saw in you?',
    'What would you love to tell them now?',
  ]),
  door('someone', 'It is for someone I love', [
    'Who is it for, and what do you wish for them?',
    'What do you hope they feel when they stand in front of it?',
  ]),
  door('teaching', 'Its number, or what it teaches', [
    'What did its teaching say that you needed to hear?',
    'Where have you met that teaching in your own life?',
  ], true),
]);

/** Openings for "Ask it something of your own". Touch one and change it freely. */
export const OWN_STARTERS: readonly string[] = Object.freeze([
  'What do I want to feel each time I walk past you?',
  'What should I remember on a hard day?',
  'What promise am I making to myself?',
  'Who do I want you to hold in your light?',
  'What am I ready to let go of here?',
  'What would I love to tell you a year from now?',
]);

/** Any question in this file by its key, for a server that places an answer. */
export function extraGardenQuestionByKey(key: unknown): GardenQuestion | null {
  if (typeof key !== 'string') return null;
  const piece = /^ul(\d{1,2})-(?:past|present|future)$/.exec(key);
  if (piece) return pieceQuestions(Number(piece[1])).find((question) => question.key === key) ?? null;
  return MORE_QUESTIONS.find((question) => question.key === key)
    ?? WHY_DOORS.flatMap((entry) => entry.questions).find((question) => question.key === key)
    ?? null;
}
