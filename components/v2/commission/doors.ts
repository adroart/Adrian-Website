import type { Question } from './Conversation';

/**
 * The two commission doors, split by scale and scope (Adrian, 16 December
 * 2026, canon/rulings.md R9): installations (public, architectural,
 * structural and larger sculptural work, often for businesses) and artworks
 * (fine art, visionary, any size). Never "for you" against "for your space":
 * every piece is for someone and their space. Routes keep their old addresses.
 * Images are existing photographs, replaced by C27 and C22 when they arrive.
 */
export const DOORS = [
  {
    to: '/commission/spaces',
    title: 'Installations',
    line: 'Public, architectural, structural and larger sculptural work, often for businesses.',
    image: '72CAF335-30B9-412C-9FB7-6F92BA637FF8_lb9gzp',
    alt: 'Spatial installation by Adrian Rasmussen',
  },
  {
    to: '/commission/personal',
    title: 'Artworks',
    line: 'Fine art and visionary pieces, made in the size you choose.',
    image: 'adriancreation_onklg1',
    alt: 'Adrian Rasmussen in the creation process',
  },
] as const;


/** A photograph the door shows to set the scene. Existing photographs only. */
export interface DoorPicture {
  image: string;
  alt: string;
}

/**
 * Everything a door says and asks, as data, so wording and questions change
 * here and the pages never do. Words are Adrian's, from the live inquiry and
 * About pages, unchanged. The three steps and their timings are the live
 * inquiry page's "what to expect".
 */
export interface DoorFlow {
  door: 'spaces' | 'personal';
  commissionType: 'spatial' | 'personal';
  title: string;
  /** Under the form's title, beside Change: which door this request is for. */
  forText: string;
  lead: string;
  /** More of his words, each its own paragraph. */
  more: string[];
  path: string[];
  pictures: DoorPicture[];
  /**
   * A picture that gives the idea of the door's scale where no photograph of
   * a built work exists yet. A render, shown on the preview only and always
   * labelled as one; a real photograph (C27) replaces it.
   */
  idea?: { src: string; alt: string; label: string };
  questions: Question[];
}

/**
 * The live inquiry page's words (components/Inquire.tsx on main), unchanged,
 * so version 2 starts from what Adrian already built (his note, 16 December
 * 2026: "Please don't start from zero").
 */
export const INQUIRE_WORDS = {
  title: 'Inquire',
  subtitle: 'Commissions and collaborations.',
  intro: 'I take on a small number of commissions each year. Some become intimate pieces for personal spaces. Others become installations that transform environments.',
  selective: 'I am selective. Not every project is the right project. The right ones find me, and I recognize them when they do.',
  pull: 'If you are feeling a pull toward working together, trust that.',
  pastLabel: 'Past commissions include',
  past: 'Oracle deck illustrations, hand-carved furniture, festival stage designs, and illuminated altar pieces.',
  formTitle: 'Tell me what you are imagining.',
  visionLabel: 'What wants to exist?',
  visionPlaceholder: 'A piece for my meditation space, something that holds stillness...',
  nameLabel: 'Name',
  emailLabel: 'Email',
  start: 'Start the conversation',
  optional: 'Optional details',
  optionalHelp: 'Helps me prepare for our conversation.',
  budgetLabel: 'Budget Range',
  locationLabel: 'Location',
  locationHint: 'City, country, or region where the piece will live.',
  direct: 'Or write directly:',
  change: 'Change',
  nextTitle: 'What Happens Next',
  questionsTitle: 'Common Questions',
  selectPath: 'Select this path',
  whileYouWait: 'While you wait',
  another: 'Send another message',
  hello: 'Just want to say hello?',
  email: 'hello@adrianrasmussen.com',
} as const;

/** WhatsApp from the live inquiry page, international format without +. */
export const WHATSAPP_NUMBER = '18313259164';

/** The live page's common questions. How long things take is in Adrian's own words of 24 December 2026 (canon S14). */
export const COMMON_QUESTIONS = [
  {
    q: 'How long does a commission take?',
    a: "All pieces are different. It depends on whether it's already designed or not, and on the workload. After we meet, we determine the timeline for it.",
  },
  {
    q: 'Where do pieces ship from?',
    a: 'Most pieces are created in my studio and ship internationally. Something I already have on hand, ready to go, is around two weeks. Custom things like frames and lighting take longer. Commissioned work ships upon completion. I handle packaging personally to ensure safe arrival.',
  },
  {
    q: 'What sizes are available?',
    a: "I work across all scales, from palm-sized talismans and jewelry to room-filling installations. For commissions, size is part of the conversation. For ready-to-ship pieces, dimensions are listed on each piece's page.",
  },
] as const;

/** The live page's budget ranges. At or above $1,000 a call is offered. */
export const BUDGET_PRESETS = ['Under $1,000', '$1,000 to $5,000', '$5,000 to $15,000', '$15,000+'] as const;
const CALL_BUDGETS = new Set<string>(['$1,000 to $5,000', '$5,000 to $15,000', '$15,000+']);

export const BUDGET_QUESTION: Question = {
  key: 'budget',
  prompt: INQUIRE_WORDS.budgetLabel,
  choices: [...BUDGET_PRESETS],
  optional: true,
};

/**
 * Past a sheet of plywood, or about $10,000, a piece is priced in conversation (H38). There is no calendar to pick a
 * time from yet, so the visitor asks for the call here. Wording waits for Adrian's yes.
 */
export const TALK_QUESTIONS: Question[] = [
  { key: 'talk', prompt: 'How would you like to talk?', choices: ['Arrange a call', 'Write by email'] },
  { key: 'when', prompt: 'When suits you, and a number to reach you', hint: 'With your time zone.', optional: true },
];

/** Where the piece will live, asked in the live page's words. */
export const LOCATION_QUESTION: Question = {
  key: 'place',
  prompt: INQUIRE_WORDS.locationLabel,
  hint: INQUIRE_WORDS.locationHint,
  optional: true,
};

/** What the visitor reads once it is sent, from the live page. */
export function sentWords(door: 'spaces' | 'personal', budget: string, call = false): { title: string; line: string; next: string; suggest: { to: string; label: string } } {
  return {
    title: 'The conversation has begun.',
    line: door === 'spaces' ? 'Your spatial vision is on its way to the studio.' : 'Your vision for a personal piece is on its way to the studio.',
    next: call || CALL_BUDGETS.has(budget)
      ? "I'll be in touch within a few days. If the project feels like a fit, we'll schedule a call to talk it through."
      : "I'll be in touch within a few days by email.",
    suggest: door === 'spaces'
      ? { to: '/creations?view=all&category=Multidimensional+Art', label: 'See Spatial Installations' }
      : { to: '/creations', label: 'Explore the Creations' },
  };
}

/** The live purchase request's own words (components/Inquire.tsx), with one plain line added: nothing is paid here. */
export const PURCHASE_WORDS = {
  title: 'Purchase request',
  shipping: 'Shipping destination (optional)',
  shippingHint: 'City, country and postal code, if applicable. I’ll confirm shipping separately.',
  notes: 'Notes or questions',
  notesPlaceholder: 'Questions or any special requests...',
  send: 'Send purchase request',
  nothingYet: 'You pay nothing now.',
  sentTitle: 'Purchase request received.',
  sentLine: (title: string) => `Your request for "${title}" is on its way to the studio.`,
  sentNext: 'I will confirm the details and follow up with next steps within a couple of days, including a separate note about shipping for your destination.',
} as const;

export const EXPECT_STEPS = [
  { label: 'You inquire', sub: 'Right now' },
  { label: 'We talk', sub: 'Within days' },
  { label: 'Creation begins', sub: "When it's right" },
] as const;

export const SPACES_FLOW: DoorFlow = {
  door: 'spaces',
  commissionType: 'spatial',
  title: 'Installations',
  forText: 'For an installation',
  lead: 'When you walk into a space, there is something you can feel. I love creating spaces that bring this through. Installations. Tea houses. Stages. The art, the ceremony, the intention. All in service of what happens between people when presence is held.',
  more: [
    'In Santa Cruz, I co-founded the Hide Gallery, which won Best Art Gallery. I helped launch First Friday, which grew from a handful of galleries into something the whole city came out for. I worked with the city and ArtSpace to bring the Tannery Lofts into being, housing for artists. Burning Man festivals. The 150-foot stage for Arise. Ceremonies, parties, shows.',
    'Now I design tea houses and spaces where people can gather. The art, the space, the ceremony. All in service of what happens between people when presence is held.',
  ],
  path: ['Conversation', 'Estimate', 'Direction', 'Making', 'Installation'],
  idea: {
    src: '/v2/renders/commission/lobby-teak-creation-unfolding-evening.jpg',
    alt: 'Creation Unfolding imagined about four metres wide on the pale wall of a teak hotel lobby, centred above a long wooden desk between two palms',
    label: 'An idea of scale: Creation Unfolding about 4.3 metres wide in a hotel lobby. The piece is a photograph, the room is rendered. Not a built work',
  },
  pictures: [
    { image: '72CAF335-30B9-412C-9FB7-6F92BA637FF8_lb9gzp', alt: 'Spatial installation by Adrian Rasmussen' },
    { image: 'innerearth_zxtjmw', alt: 'Immersive installation space' },
    { image: '2023-04-11_IMG_2242_tcujw8', alt: 'Gathering and connection' },
  ],
  questions: [
    { key: 'space', prompt: INQUIRE_WORDS.visionLabel, hint: 'The place, and the work it needs.', multiline: true },
    { key: 'wall', prompt: 'How large is the wall or the room?', hint: 'Rough sizes are fine.', optional: true },
    LOCATION_QUESTION,
    { key: 'timing', prompt: 'Is there a timing in mind?', optional: true },
    BUDGET_QUESTION,
  ],
};

export const PERSONAL_FLOW: DoorFlow = {
  door: 'personal',
  commissionType: 'personal',
  title: 'Artworks',
  forText: 'For an artwork',
  lead: 'Something for your home, your altar, your life. A centerpiece. An alternative to passive consumption. A place to sit with. To feel held. To feel connected. Created from conversation about what wants to exist.',
  more: [
    "Some pieces are intimate enough to hold. Others transform entire environments. They've found their way into homes and spaces across dozens of countries. I work globally, with each piece shaped through conversation, place, and presence.",
  ],
  path: ['Conversation', 'Estimate', 'Direction', 'Making', 'Handover'],
  pictures: [
    { image: 'comission_qhcdmn', alt: 'Detail of a commissioned piece' },
    { image: 'Untitled_eidlbn', alt: 'Personal commission piece by Adrian Rasmussen' },
    { image: 'adriancreation_onklg1', alt: 'Adrian Rasmussen in the creation process' },
  ],
  questions: [
    { key: 'hold', prompt: INQUIRE_WORDS.visionLabel, placeholder: INQUIRE_WORDS.visionPlaceholder, multiline: true },
    { key: 'size', prompt: 'What size are you imagining?', hint: 'Any size: pieces are made and painted to order.', optional: true },
    LOCATION_QUESTION,
    BUDGET_QUESTION,
  ],
};

/** What the studio reads, built from the answers. */
export function composeVision(flow: DoorFlow, answers: Record<string, string>, reference?: { title: string }): string {
  if (flow.door === 'spaces') {
    return [answers.space?.trim(), answers.wall?.trim() ? `Size: ${answers.wall.trim()}` : ''].filter(Boolean).join('\n\n');
  }
  return [
    (reference ? `A piece like "${reference.title}". ` : '') + (answers.hold?.trim() ?? ''),
    answers.size?.trim() ? `Size: ${answers.size.trim()}` : '',
    answers.talk ? `How to talk: ${answers.talk}${answers.when?.trim() ? `. ${answers.when.trim()}` : ''}` : '',
  ].filter(Boolean).join('\n\n');
}
