/**
 * The creation list items a placeholder can wait for, with the short name the
 * preview shows. Numbers and names follow todo/plans/rebuild/framework/creation-list.md.
 */
export const CREATION_ITEMS = {
  C01: 'Count the originals',
  C02: 'Measure the hero pieces',
  C04: 'Three choices, and the first hall',
  C05: 'Layer outlines',
  C06: 'Layer sheet',
  C08: 'Approve each model',
  C09: 'Display drawing',
  C10: 'The engraved drawing',
  C11: 'The light set',
  C12: 'The close-ups',
  C16: 'Cut-outs',
  C17: 'One wide edge photograph',
  C18: 'Five stations of one piece',
  C20: 'One film of you speaking',
  C21: 'First bench entry',
  C22: 'Portrait at the bench',
  C23: 'Hands, three clips',
  C24: 'Four series talks',
  C26: 'Three walls',
  C27: 'One documented space',
  C28: 'Layer names',
  C29: 'Match stories to works',
  C30: 'Five sentences',
  C31: 'One commission story',
  C33: 'Works in public places',
} as const;

export type CreationItem = keyof typeof CREATION_ITEMS;
