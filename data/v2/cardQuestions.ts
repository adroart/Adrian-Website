/**
 * Questions grown from each Universal Language piece's own card on Mandala
 * Codes (the adroart/mandalacodes repo, cards/NN.md: its centre line and CODE).
 * Three per card, one for each of Adrian's times. They join his twelve on the
 * garden ring, marked "From its card".
 *
 * Adrian 22 December 2026 picked "Yes, draft all 64" (ruling G61). Every
 * line here is a DRAFT until he approves or rewrites it; they are listed in
 * todo/plans/rebuild/garden-card-questions.md for him.
 *
 * Keys are stable: card-<n>-past, card-<n>-present, card-<n>-future. Change
 * the words freely; never reuse a key for a different question.
 */
export interface CardQuestions { past: string; present: string; future: string }

export const CARD_QUESTIONS: Readonly<Record<number, CardQuestions>> = Object.freeze({
  1: { past: 'When did something come through you that you could not have planned?', present: 'What is wanting to be made through you right now?', future: 'What would you like to bring into the world that is not here yet?' },
  2: { past: 'What came into your life that you would not have chosen, and grew into a gift?', present: 'What are you carrying right now, while it grows?', future: 'What are you making room for, so it can reach you?' },
  3: { past: 'When did something turn out better because you let it change along the way?', present: 'What are you playing with now, still trying one way and another?', future: 'What new thing would you love to see take shape, in its own time?' },
  4: { past: 'What took you a long time to understand, and was worth every question?', present: 'What are you trying to understand right now?', future: 'What would you like the people after you to understand that took you years?' },
  5: { past: 'What came to you in its own time, after a long wait?', present: 'What are you waiting for now, and trusting will come?', future: 'What do you want to be ready for when its time comes?' },
  6: { past: 'When did letting your guard down turn a hard moment into closeness?', present: 'Who would you like to be closer to right now?', future: 'What peace would you like to make that has not been made yet?' },
  7: { past: 'Who guided you without ever telling you what to do?', present: 'Who is looking to you right now, to help them find their own way?', future: 'What would you like to help a group of people find together?' },
  8: { past: 'When did being wholly yourself bring the right people to you?', present: 'Where in your life are you most free to be yourself?', future: 'Who do you hope will recognise you, as you really are?' },
  9: { past: 'What did you reach one small step at a time?', present: 'What small step today is part of something you love?', future: 'Where will the path you are walking now take you, if you keep going?' },
  10: { past: 'When did you feel most at home in your own skin?', present: 'Where can you simply be as you are today?', future: 'How would you like to walk through the rest of your life?' },
  11: { past: 'What dream has pulled your life toward it?', present: 'What do you hold as high as you dare?', future: 'What would the world look like if your highest hope came true?' },
  12: { past: 'When did your heart know something was real before you could say why?', present: 'What or who has your heart fallen in love with lately?', future: 'What would you like your heart to be free to choose?' },
  13: { past: 'What story from your past is still teaching you?', present: 'Who has told you something they had kept from everyone else?', future: 'What would you like to be trusted to hold?' },
  14: { past: 'What work have you loved so much you forgot the time?', present: 'What do you have more of right now than you need?', future: 'What would you like to share from what your work has given you?' },
  15: { past: 'What ordinary day do you remember as quietly beautiful?', present: 'Who are the people you see every day, and what do they bring you?', future: 'What would you like to come to you, if you slowed down enough to let it?' },
  16: { past: 'What did you begin before you felt ready?', present: 'What is your hand learning by heart these days?', future: 'What would you like to start today and master over the years?' },
  17: { past: 'What did you see coming long before anyone was ready to hear it?', present: 'Where do you sense things are heading?', future: 'What do you hope will be true in twenty years?' },
  18: { past: 'What came to you broken that you made whole again?', present: 'What are you mending right now?', future: 'What would you like to leave sounder than you found it?' },
  19: { past: 'Who felt what you needed before you said a word?', present: 'Who near you is missing something you could give?', future: 'Who would you like to be there for, wanting nothing back?' },
  20: { past: 'When did stopping to look at your life show you what to do?', present: 'What do you see when you look at your life just as it is today?', future: 'What would you like to choose with a calm and clear heart?' },
  21: { past: 'When did people trust you to decide when everyone was stuck?', present: 'Where could you loosen your grip and let others stand with you?', future: 'What would you like to take responsibility for?' },
  22: { past: 'What hard feeling did you carry all the way through, and come out kinder?', present: 'What are you feeling right now that wants to be felt?', future: 'How would you like to be there for others when things get hard?' },
  23: { past: 'What did you let go of that made your life simpler and better?', present: 'What is the one thing that truly matters in your life right now?', future: 'What would you like your days to have more room for?' },
  24: { past: 'What new idea came to you in a quiet moment?', present: 'What are you turning over again and again, waiting to see in a new way?', future: 'What would you love to see with fresh eyes?' },
  25: { past: 'When did letting something be as it is set you free?', present: 'What are you learning to love just as it is?', future: 'Where would you like to belong?' },
  26: { past: 'What did you believe in strongly enough to win others over?', present: 'What true thing are you working toward?', future: 'What would you like to achieve, so you can finally rest?' },
  27: { past: 'Who looked after you when you needed it most?', present: 'Who depends on you right now, and how are you feeding yourself?', future: 'Who would you like to care for in the years ahead?' },
  28: { past: 'What frightened you that you faced anyway?', present: 'What matters enough to you now to give it everything?', future: 'What would you like your life to have been for?' },
  29: { past: 'What did you say yes to with your whole self, and where did it lead?', present: 'What are you all in on right now?', future: 'What would you like to see through to its end?' },
  30: { past: 'What passion has stayed lit in you for years?', present: 'What do you long for right now?', future: 'What fire would you like to keep burning?' },
  31: { past: 'When did you say what everyone was feeling?', present: 'What do the people around you need to hear?', future: 'What would you like to speak up for?' },
  32: { past: 'What friendship or plan has lasted, and why?', present: 'What are you choosing to keep, and what to let go?', future: 'What would you like to last long after you?' },
  33: { past: 'What time in your life are you still learning from?', present: 'What do you need some time alone to understand?', future: 'What have you lived that could one day help someone else?' },
  34: { past: 'When did your whole body rise to something real?', present: 'What is calling on your strength right now?', future: 'What would you like to put your strength behind?' },
  35: { past: 'What adventure found you close to home?', present: 'Who is in front of you right now that you could meet more fully?', future: 'What new ground would you like to explore?' },
  36: { past: 'What hard time opened your heart wider?', present: 'What are you holding in your heart right now?', future: 'Who would you like to be there for in their hard times?' },
  37: { past: 'Whose table always had a place for you?', present: 'Who are the people who are yours, and what do they need?', future: 'Who would you like to gather around your table?' },
  38: { past: 'What did you stay with until it grew into something?', present: 'What are you choosing to hold on to?', future: 'What would you like to stay with until it matures?' },
  39: { past: 'When did a blocked road give you the energy to go another way?', present: 'What do you love enough to spend your energy on?', future: 'What would you like to keep the spark of a child for?' },
  40: { past: 'What did you see through to the end because it was truly yours?', present: 'What do you need to say no to, to keep your strength?', future: 'What would you like to give your strength to for a long time?' },
  41: { past: 'What ending turned out to be a beginning?', present: 'What better life can you picture right now?', future: 'What is the nearest step toward the life you long for?' },
  42: { past: 'What did you see all the way through, from start to end?', present: 'What is ripe now and ready to let go?', future: 'What would you like to pass on from what you have gained?' },
  43: { past: 'What clear flash of insight changed your life?', present: 'What would you like quiet room in your day for?', future: 'What would you like to suddenly understand?' },
  44: { past: 'Who did you know belonged in your life from the first moment?', present: 'Who are you drawn to right now?', future: 'What company would you like to gather around you?' },
  45: { past: 'When did sharing what you had leave everyone better off?', present: 'Who could you give more freedom to?', future: 'What would you like everyone around you to have enough of?' },
  46: { past: 'When did life get easier the moment you stopped fighting it?', present: 'Where can you let go a little more today?', future: 'What would you like to enjoy simply for the joy of it?' },
  47: { past: 'What fear did you face and grow beyond?', present: 'What gives you hope on the days life hems you in?', future: 'What would you like to outgrow?' },
  48: { past: 'When were you asked for more than you had, and found it anyway?', present: 'What are you being asked for now that you do not yet know how to give?', future: 'What do you hope the people who come to you will find when they draw from you?' },
  49: { past: 'What change did you make in your life that others later asked you about?', present: 'What in your life no longer fits you?', future: 'What change would you like to start with yourself?' },
  50: { past: 'When did steadying yourself help everyone around you settle?', present: 'What do the people near you need right now?', future: 'What balance would you like to bring into your home?' },
  51: { past: 'What shock carried you somewhere new?', present: 'What path are you walking that no one has walked before?', future: 'Where would you like to go first?' },
  52: { past: 'What became clear once you stopped and stayed still?', present: 'What is quiet on the outside of your life, and moving inside?', future: 'What are you letting ripen until it is ready?' },
  53: { past: 'What did you start that grew beyond anything you planned?', present: 'What new beginning is stirring in you?', future: 'What would you like to let grow in its own time?' },
  54: { past: 'What have you risen to from where you started?', present: 'Who could rise beside you?', future: 'What would you like to climb toward?' },
  55: { past: 'When did you feel free inside, whatever the day brought?', present: 'What are you feeling fully right now?', future: 'What would you like to feel lighter about?' },
  56: { past: 'What journey became a story you still tell?', present: 'What are you taking in with your whole attention these days?', future: 'Where would you like life to take you next?' },
  57: { past: 'When did a quiet hunch lead you the right way?', present: 'What is your intuition telling you now?', future: 'Which way would you like your life to open?' },
  58: { past: 'What joy did you share that came back to you?', present: 'What would make things better for the people around you?', future: 'What joy would you like to give away?' },
  59: { past: 'Who saw all of you and stayed?', present: 'What would you like to be honest about with your own heart?', future: 'Who would you like to let closer?' },
  60: { past: 'What did you build within limits that made it stronger?', present: 'What edges in your life are starting to hurt?', future: 'What would you like to build that lasts?' },
  61: { past: 'What question with no answer moved you to make something?', present: 'What feels true to you, whatever anyone else says?', future: 'What would you like to make from what inspires you?' },
  62: { past: 'What small thing did you do so well it led to something great?', present: 'What small thing are you getting right these days?', future: 'What great thing would you like to grow from small things done well?' },
  63: { past: 'What did you keep asking about until you found the answer?', present: 'What are you curious about right now?', future: 'What would you like to understand all the way?' },
  64: { past: 'What change scattered your life and became something new?', present: 'What shape can you see in the pieces in front of you?', future: 'What does your imagination show you, that you would like to build?' },
});

export type CardTime = keyof CardQuestions;
export const CARD_TIMES: readonly CardTime[] = ['past', 'present', 'future'];
export const cardQuestionKey = (card: number, time: CardTime) => `card-${card}-${time}`;
