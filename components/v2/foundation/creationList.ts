/**
 * The creation list items a placeholder can wait for, with the short name the
 * preview shows. Numbers and names follow todo/plans/rebuild/framework/creation-list.md
 * exactly. The numbers never change: C14 and C19 are not used, C36 and C37
 * were added at the end on 15 December, and C43 to C50 (the making) on 16 December.
 */
export const CREATION_ITEMS = {
  C01: 'Count the originals',
  C02: 'Measure the hero pieces',
  C03: 'Sizes for three Signature Pieces',
  C04: 'Four choices',
  C05: 'Layer outlines',
  C06: 'Layer sheet',
  C07: 'Layer photographs, for new pieces only',
  C08: 'Approve each take-apart',
  C09: 'Approve each display drawing',
  C10: 'The engraved drawing for Light Codes',
  C11: 'The lights',
  C12: 'Close and Back',
  C13: 'Set up the rig, once',
  C15: 'You beside a piece',
  C16: 'Cut-outs',
  C17: 'The side',
  C18: 'Five stages of one piece',
  C20: 'One film of you speaking',
  C21: 'First bench entry',
  C22: 'Portrait at the bench',
  C23: 'Hands, three clips',
  C24: 'Four series talks',
  C25: 'A piece in your words',
  C26: 'Six walls',
  C27: 'One documented space',
  C28: 'Layer names',
  C29: 'Match stories to works',
  C30: 'Five sentences',
  C31: 'One commission story',
  C32: 'Approve new lines',
  C33: 'Works in public places',
  C34: 'Invite earlier caretakers',
  C35: 'Light works, off and on',
  C36: 'Drawing time lapse',
  C37: 'Bench sound',
  C43: 'The cutting roll',
  C44: 'The engraving roll',
  C45: 'The painting roll',
  C46: 'The gluing roll',
  C47: 'The crystals roll',
  C48: 'The hanging roll',
  C49: 'The outline of each piece',
  C50: 'The staining roll',
  C51: 'The pencil sketch, rendered by Astra',
} as const;

export type CreationItem = keyof typeof CREATION_ITEMS;
