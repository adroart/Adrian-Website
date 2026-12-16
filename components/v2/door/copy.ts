/**
 * Every visible word of the door (canon/why/totality.md 8.3, ticket G3).
 *
 * ALL PLACEHOLDER. Adrian has not written these. Lines marked PROPOSED in 8.3
 * are used as proposed; the rest are plain stand-ins in his register. Replace
 * them here and nowhere else; the guard test reads this file for banned words.
 */
export const DOOR_COPY = {
  placeholder: true,
  /** the line on piece pages and the Atlas (framework C32, awaiting his approval) */
  invite: 'Do you live with one of these?',
  /** 8.3 PROPOSED, above the form */
  title: 'Tell Adrian which piece, and how it came to you.',
  steps: {
    piece: { prompt: 'Which piece lives with you?', hint: 'Choose it by its photograph.' },
    when: { prompt: 'Roughly when did it come to you?', hint: 'A year is enough.' },
    where: { prompt: 'And where?', hint: 'A city, a market, a gallery, a friend.' },
    story: { prompt: 'Anything else Adrian should know?', hint: 'How it came to you, if you would like to tell him.' },
    photo: { prompt: 'A photograph of it where it lives.', hint: 'Only Adrian sees it.' },
    name: { prompt: 'Your name.' },
    email: { prompt: 'Where can Adrian write to you?', hint: 'An email address.' },
  },
  review: 'This is what Adrian will receive.',
  send: 'Send to Adrian',
  next: 'Next',
  back: 'Back',
  skip: 'Not now',
  choose: 'Choose a photograph',
  search: 'Find a piece by name',
  /** 8.3 PROPOSED confirmation. The same words for everyone, always. */
  sent: 'Thank you. Adrian will write to you.',
  failed: 'It did not send. Please try again in a moment.',
  photoTooLarge: 'That photograph is too large. One under 8 MB, please.',
  privacy: 'What you send is private to Adrian. Nothing is shown on the site until he has written to you.',
} as const;
