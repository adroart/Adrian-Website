import { PLACEHOLDERS } from '../copy';

/**
 * The words of keeping a piece by its underside. Adrian approved the design
 * they come from on 23 December 2026; the exact wording is still his to change,
 * so every line is marked as unwritten. His locked screens are used as they are.
 */
const ph = (words: string): string => {
  PLACEHOLDERS.add(words);
  return words;
};

export const KEEP = {
  name: ph('Your name'),
  email: ph('Your email'),
  city: ph('The city it lives in'),
  light: ph('Light it'),
  hidden: ph('There is no password. Your name and city stay hidden until you choose to show them.'),
  gift: ph('This is a gift for someone'),
  ask: ph('Ask them'),
  mine: ph('If you are its keeper, this signs you in.'),
  notNow: ph('Not now'),
  missing: ph('Fill in each box to go on.'),
  badEmail: ph('That email does not look right.'),

  numberHead: ph('Six numbers, sent to you'),
  numberBody: (email: string) => ph(`We sent them to ${email}.`),
  number: ph('The six numbers'),
  again: ph('Send them again'),
  sentAgain: ph('Sent again.'),
  otherEmail: ph('Use another email'),
  lost: ph('I can’t open that email'),
  wrongNumber: ph('Those numbers did not match. Try again, or have them sent again.'),
  unreachable: ph('That did not reach us. Try again in a moment.'),
  tooMany: ph('That was tried too many times. Wait an hour, then try again.'),

  giftHead: ph('Leave your wishes with it'),
  giftBody: ph('They stay sealed until the one you give it to makes it theirs.'),
  giftField: ph('Your wishes'),
  giftSeal: ph('Seal your wishes'),
  giftRefused: ph('Use up to 2,000 letters, with no email address in them.'),
  sealedHead: ph('Your wishes are sealed'),
  sealedBody: ph('Give the piece as it is. When they scan the underside, your words are the first thing they meet.'),
  toPiece: ph('Back to the piece'),

  lighting: ph('Your light is coming on'),
  asking: ph('We are writing to its keeper'),
  wordsHead: ph('Words left for you'),

  lightBody: ph('What you place in it lives with it.'),
  firstWords: ph('Leave the first words'),
  later: ph('Later'),

  backupHead: ph('Add a backup email'),
  backupBody: (title: string) => ph(`If someone ever tries to take ${title}, this is how we reach you.`),
  backupField: ph('Backup email'),
  backupPill: ph('Protect my piece'),
  backupSame: ph('That is your main email. Use a different one.'),
  backupSentHead: ph('One tap in that inbox'),
  backupSentBody: (email: string) => ph(`We wrote to ${email}. Say yes there, and it protects your piece.`),
  backupNotSent: ph('That letter did not go out. Check the address and try again.'),
  backupWaiting: ph('Your backup email is waiting for its yes'),
  backupLabel: ph('Backup email'),
  backupChange: ph('Change it'),
  go: ph('Continue'),

  handHead: ph('Pass it on'),
  handBody: ph('If you are together, tap below, then give them the piece. They scan the underside, and it becomes theirs.'),
  handApart: ph('If you are apart, just send it. When they scan it, we will ask you.'),
  handPill: ph('We are together'),
  handNowHead: ph('Give them the piece'),
  handNowBody: (title: string) => ph(`Whoever scans the underside in the next half hour becomes the keeper of ${title}.`),
  handStop: ph('Stop, it is still mine'),
  handClosed: ph('The half hour is over. Nothing moved.'),
  handedBody: (title: string) => ph(`Its keeper is giving you ${title}.`),
  toldThem: ph('Nothing moved. We have told the person who asked.'),

  confirmHead: ph('Protect a piece with this email?'),
  confirmBody: ph('If anyone ever tries to take it, we will write here too, and one tap says no.'),
  confirmPill: ph('Yes, protect it'),
  confirmedHead: ph('It is protected'),
  confirmedBody: ph('You can close this page.'),
  refuseHead: (title: string) => ph(`Is ${title} still yours?`),
  refuseBody: ph('Someone entered the code written under it and asked to become its keeper. Nothing has moved.'),
  refusePill: ph('It is still mine'),
  refuseNote: ph('To let it go to them, sign in and open the piece.'),
  refusedHead: ph('It stays with you'),
  refusedBody: ph('Nothing moved.'),
  recoverHead: ph('Make this your main email?'),
  recoverBody: ph('You sign in with it from now on. The old email stops working, and everyone signed in is signed out.'),
  recoverPill: ph('Make this my email'),
  recoveredHead: ph('You can come back in'),
  recoveredBody: ph('Open your piece and sign in with this email.'),
  inUse: ph('This email already has its own account here. Write to hello@adrianrasmussen.com and Adrian will help.'),
  overHead: ph('This link is over'),
  overBody: ph('It was already used, or it is too old, or the question was answered.'),
  lostHead: ph('Come back in'),
  lostBody: ph('If you lost your main email, we can write to your backup email.'),
  lostPill: ph('Write to it'),
  lostSentHead: ph('Look in that inbox'),
  lostSentBody: ph('If that is a backup email here, a letter is on its way.'),
} as const;
