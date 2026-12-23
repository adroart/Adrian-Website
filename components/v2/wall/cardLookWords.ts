/*
 * Sample guest book entries for the ten card looks (preview only). Nobody
 * real: the people, words and handles are invented, and no link leaves the page.
 */
export type GuestEntry = {
  id: string;
  name: string;
  when: string;
  words: string;
  instagram?: string;
  website?: string;
  /** they chose to let people write to them; the address itself is never printed */
  email?: boolean;
};

export const GUEST_ENTRIES: readonly GuestEntry[] = [
  {
    id: 'g1', name: 'Mara', when: 'This evening', instagram: '@mara.sample', email: true,
    words: 'We sat under it all night talking about Dad.\n\nI kept finding new doorways in it. Every time the conversation went quiet, one of us would point at another one. By the end we were laughing the way he used to make us laugh.\n\nI want some of that evening to stay in here with it.',
  },
  {
    id: 'g2', name: 'Tom and Ines', when: 'Yesterday', website: 'tomandines.example',
    words: 'For the two of you, and the house you are building. May it hold every dinner, every argument and every making up.\n\nWith love from the other side of the table.',
  },
  {
    id: 'g3', name: 'Someone', when: 'Last week',
    words: 'My grandmother would have loved this. I am leaving her a little light here.',
  },
  {
    id: 'g4', name: 'Noor', when: 'Last week', instagram: '@noor.sample', website: 'noor.example', email: true,
    words: 'I came for ten minutes and stayed an hour.\n\nI am a dancer, and I have been stuck on a piece for months. Standing here I finally understood that it opens from the middle. If you make things too, write to me. I would love to know what this one gave you.',
  },
  {
    id: 'g5', name: 'Elias', when: 'In November', instagram: '@elias.sample',
    words: 'I promised myself I would stop rushing. This is the first thing I looked at slowly.',
  },
  {
    id: 'g6', name: 'June', when: 'In November', email: true,
    words: 'We got engaged in this room. I looked at the center of it while I waited for an answer, and I will remember it for the rest of my life.',
  },
];
