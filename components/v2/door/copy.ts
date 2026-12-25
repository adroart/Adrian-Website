/**
 * Every visible word of the door that is not already Adrian's (canon/why/
 * totality.md 8.3, ticket G3).
 *
 * The door walks through the collector house: it opens on the four screens and
 * asks "Where it lives" in Adrian's locked words (components/collector/copy.ts).
 * Everything below is PLACEHOLDER: plain stand-ins in his register, marked on
 * screen as unwritten. Replace them here and nowhere else; the guard test reads
 * this file for banned words.
 */
export const DOOR_COPY = {
  placeholder: true,
  /** the line on piece pages and the Atlas (framework C32, awaiting his approval) */
  invite: 'Do you live with one of Adrian’s pieces?',
  eyebrow: 'Bringing your piece home to the grid',

  photosHead: 'Show it to Adrian',
  photosBody: 'A photograph or two of your piece where it lives. Up to four.',
  photosAdd: 'Add a photograph',
  photosAddMore: 'Add another',
  photosRemove: 'Remove',
  photosTooLarge: 'That photograph is too large. One under 8 MB, please.',

  pieceHead: 'What you call it',
  pieceBody: 'Its name, if it came with one, or the name it has in your home. And roughly how big it is.',
  fieldTitle: 'Its name',
  hintTitle: 'or what you call it',
  fieldSize: 'Its size',
  hintSize: 'about 60 cm across',

  cameHead: 'How it came to you',
  cameBody: 'Roughly when, and where. A year is enough. A city, a market, a gallery, a friend.',
  fieldWhen: 'When',
  hintWhen: 'a year, or a season',
  fieldWhere: 'Where',
  hintWhere: 'a place, or a person',

  storyHead: 'Its story with you',
  /** Adrian's own words, 25 December 2026 */
  storyBody: 'The experiences that you’ve had so far, what it’s been in your life, what drew you to it.',
  storyHint: 'Write as much or as little as you like',

  youHead: 'Where Adrian can write to you',
  youBody: 'He will write to you himself, with a personal link that registers your piece in your name.',
  fieldName: 'Your name',
  fieldEmail: 'Email',
  hintEmail: 'you@somewhere',

  reviewHead: 'This is what Adrian will receive',
  reviewBody: 'Nothing is shown on the site until he has written to you and you have said yes.',
  /** Off unless they choose it (canon/rulings.md G83). Under it stands LASTING_LINE. */
  show: 'Show my photograph, when and where it came to me, and its story with my piece on the globe',
  showNot: 'Otherwise only Adrian sees them.',
  reviewPhotos: 'Photographs',
  reviewNone: 'Not yet',
  send: 'Send to Adrian',
  sending: 'Sending',
  next: 'Continue',
  later: 'Leave this for now',
  back: 'Back',

  needPiece: 'Show Adrian the piece first: a photograph, its name, or a few words about it.',
  needName: 'Your name, so Adrian knows who to write to.',
  needEmail: 'An email address Adrian can write to.',

  /** 8.3 PROPOSED confirmation. The same words for everyone, always. */
  sentHead: 'Thank you. Adrian will write to you.',
  sentBody: 'When he does, the link in his letter registers your piece in your name. Then it takes its place in the grid, and its light comes on.',
  sentReturn: 'Return to the site',
  /** journeys gap J9: a second way on, to the grid they were just told about */
  sentAtlas: 'See the grid',
  failed: 'It did not send. Please try again in a moment.',
} as const;
