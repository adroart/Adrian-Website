/**
 * The words of registering a piece in version 2: unlock, the vault, the four,
 * the gathering and "You are Light N". Every string is the existing caretaker
 * journey's own, never rewritten here (Adrian, 17 December: "don't lose it").
 *
 *   page, code, threshold, four, gathering, ignition: Adrian's locked words from
 *     components/collector/copy.ts, mirrored exactly (tests/v2-begin.test.ts).
 *   states: the existing journey's held/plate/offline/account lines. These are
 *     still drafts in copy.ts (placeholders), not Adrian's settled words.
 *   walk: lines the existing journey drew from his second walk
 *     (components/collector/walk.tsx), also drafts.
 *
 * The sample piece in the locked lines is Earth's Breath and Light 47; the page
 * swaps in the real piece and its real light number (withPiece, withLight).
 */
export const BEGIN_WORDS = Object.freeze({
  "page": {
    "begin": "Begin",
    "unclaimedNote": "This piece has no home yet. Begin gives it one."
  },
  "code": {
    "help": "Turn the piece over. The code is written on its underside, and only its caretaker can see it.",
    "warn": "Whoever holds the code holds access. Keep it safe.",
    "noCode": "I don’t have a code",
    "wrongHead": "The code is not true",
    "wrongBody": "It did not match this piece. Turn it over and look again; if it still will not open, Adrian will help.",
    "tryAgain": "Try again",
    "contact": "Contact Adrian",
    "stateWaiting": "Waiting",
    "stateReading": "Reading",
    "stateTrue": "True"
  },
  "threshold": {
    "trueHead": "The code is true",
    "trueBody": "Earth’s Breath is real, and it is in your hands. It is one light in the Resonant Grid: a living artwork spread across the world. The next few minutes register it as authentic and as yours, and give it its place.",
    "trueContinue": "Continue",
    "trueFork": "This piece is for someone else",
    "forkHead": "For someone else",
    "forkGift": "Giving it as a gift",
    "forkGiftNote": "leave your wishes with the piece; they are sealed until its new caretaker unlocks it",
    "forkPass": "Passing on my own piece",
    "forkPassNote": "begin handing your caretakership to another",
    "receivingHead": "A passing begins",
    "receivingBody": "Earth’s Breath is real, and it is in your hands. But it is held by another caretaker, and nothing moves without them. We will ask them to let go; when they do, it becomes yours to carry.",
    "writtenHead": "We have written to its caretaker",
    "writtenBody": "Earth’s Breath is registered to someone. They will confirm the letting go. If thirty days pass in silence, with reminders along the way, the piece passes to you and both of you are told.",
    "writtenReturn": "Return to the piece"
  },
  "four": {
    "pullHead": "You felt the pull",
    "pullBody": "Perhaps it was beauty. Or the story. Or just a feeling beyond words. There was a connection.",
    "gridHead": "The resonant grid",
    "gridBody": "The ones who hold these creations feel it too. They weave a grid across the planet. And you are a part of that.",
    "loveHead": "When you focus your love, it grows",
    "loveBody": "Infuse your love into this art and its light shines brighter. Every time you see it, you will feel everything it holds, and the resonance you have placed within it.",
    "carriesHead": "It carries on",
    "carriesBody": "Hundreds of years from now, whoever is fortunate enough to caretake this art will feel the love you have infused it with today. Everything you enter now will live with it forever.",
    "carriesBody2": "So take a moment, and write your story.",
    "carriesBegin": "Begin"
  },
  "gathering": {
    "eyebrow": "Registering Earth’s Breath",
    "livesHead": "Where it lives",
    "livesBody": "A light must live somewhere.",
    "livesNote": "Its light shows at city level at most, never an address. If even the city feels close, you can widen it to the region: the light stays true but cannot be pinpointed.",
    "fieldCity": "City",
    "hintCity": "where the art hangs",
    "bornHead": "Who you are",
    "bornBody": "For the piece’s astrology, and for the ones who will find you through it.",
    "bornNote": "A full reading needs all three. They are never shown to anyone; only what they produce can be, and only if you choose.",
    "bornWhy": "Why we ask",
    "fieldDate": "Date",
    "fieldTime": "Time",
    "fieldPlace": "Place of birth",
    "hintDate": "dd / mm / yyyy",
    "hintTime": "hh : mm",
    "hintPlace": "city, country",
    "linksHead": "Your links",
    "linksBody": "For the people your piece moves, so they can find who holds it. Everything you add here shows on the piece’s page; leave out anything you would rather keep to yourself.",
    "fieldSite": "Your website",
    "hintSite": "yourname.com",
    "linksAdd": "Add a social link",
    "linksAddNote": "Instagram · X · Facebook · and more",
    "explainHead": "What this is for",
    "explainBody": "Your birthday ties your piece to your astrology, and it lets the piece mark your day: once a year, near your birthday, it asks for a moment with you. Your links are for the people your piece moves, so they can find who holds it. Nothing here is shown without your choice, and everything can be added later.",
    "explainAdd": "Add it now",
    "explainSkip": "Skip anyway",
    "skip": "Skip for now",
    "continue": "Continue",
    "required": "The piece is not registered until this is placed. Leaving now leaves it unregistered; nothing you have written is lost."
  },
  "ignition": {
    "head": "You are Light 47",
    "body": "Earth’s Breath now shines at city level from where you are. Never an address, never your name unless you opened them.",
    "pill": "Open its page"
  },
  "states": {
    "accountHead": "One account, every piece",
    "accountBody": "The code proves the piece is in your hands. The account is where what you place in it lives, and it is the same account across everything of Adrian’s.",
    "accountMake": "Make your account",
    "accountHave": "I already have one",
    "heldHead": "This piece is held",
    "heldBody": "Someone is already its caretaker. If it has come to you, the passing is theirs to open from the inside, and Adrian can settle it when they cannot.",
    "heldBody2": "The piece keeps what it holds either way. Nothing is lost by waiting.",
    "heldWrite": "Write to Adrian",
    "plateHead": "The plate on this piece was replaced in 2025.",
    "plateBody": "The code you scanned belongs to the first plate and still leads here. One piece, one record, and both plates are part of its story.",
    "offlineHead": "Your words are here",
    "offlineBody": "The piece could not be reached just now. What you wrote is on this phone and stays until it lands.",
    "offlineRetry": "Try again"
  },
  "walk": {
    "forkLine": "Is this piece for someone else? Leave your message with it.",
    "placementLabel": "Place this artwork on the grid",
    "placementNote": "Show its city, never an address. Your name stays hidden unless you choose to share it separately.",
    "birthdayPurpose": "Your birthday ties your piece to your astrology, and it lets the piece mark your day: once a year, near your birthday, it asks for a moment with you.",
    "lampName": "Your name",
    "lampNameNote": "Show your name as the caretaker who placed this artwork. Off until you tick it. Your face is a separate choice.",
    "lampFace": "Your face",
    "lampFaceNote": "Off until you tick it, and separate from your name.",
    "lampChart": "Your chart",
    "lampChartNote": "What your birth details produce, never the details themselves. Off until you tick it.",
    "lampWork": "Your work",
    "lampWorkNote": "Your business, for the people your piece moves. Off until you tick it.",
    "lampMission": "Your mission",
    "lampMissionNote": "Off until you tick it.",
    "verifyHead": "Confirm your email first",
    "verifyBody": "You are signed in, and the piece will not bind to an account whose email has not been confirmed. Sign in again with an emailed code and it is confirmed in the same motion. Your code stays held while you do it.",
    "verifyPrimary": "Email me a code"
  }
} as const);

/** The sample piece name inside the locked lines. */
export const SAMPLE_PIECE = 'Earth’s Breath';
/** The sample light number inside the locked ignition head. */
export const SAMPLE_LIGHT = 47;

export function withPiece(line: string, title: string): string {
  return line.split(SAMPLE_PIECE).join(title);
}

export function withLight(line: string, light: number): string {
  return line.replace(String(SAMPLE_LIGHT), String(light));
}
