/**
 * Adrian's biography for the v2 About page, copied word for word from
 * components/About.tsx (the live page, which stays untouched until launch).
 * When the v2 About goes live, About.tsx is retired and this is the one copy.
 */
export const ABOUT_LEAD = 'I create art and spaces of presence and connection.';

/**
 * How each section is set, after the live page's layout (Adrian, 16 December
 * 2026: what he built before "looked really good and felt really good"; give
 * it extra sparkle). Pictures are the live page's own.
 */
export type AboutLook = 'hero' | 'beside' | 'timeline' | 'dark-beside' | 'dark-centre';

export interface AboutPicture { image: string; alt: string }

export const ABOUT_TAG = 'Technician of the Sacred';

/** Full-bleed bands between sections, as on the live page. */
export const ABOUT_BANDS = {
  /** The Star Dance film, after The Root. */
  // Through functions/v2/film, which serves it in the parts an iPhone asks for.
  film: '/v2/film/about/star-dance.mp4',
  /** After The Team: two spaces built together, his existing photographs (H14). */
  spaces: [
    { image: '72CAF335-30B9-412C-9FB7-6F92BA637FF8_lb9gzp', alt: 'Spatial installation by Adrian Rasmussen' },
    { image: 'innerearth_zxtjmw', alt: 'Immersive installation space' },
  ],
} as const;

/**
 * His works, shown as themselves (cut out of their own photographs), in the
 * slow row under the opening and beside the steps of The Path. Pictures only:
 * no words of his are added for them.
 */
export const ABOUT_WORKS = ['SIG-105', 'SIG-112', 'SIG-102', 'UL-104', 'MAN-004', 'LC-105', 'OBJ-004', 'SIG-107', 'UL-108', 'LC-122'] as const;
/** Pictures beside The Path's steps, by step: the laser-cut work, then lit pieces. */
export const ABOUT_PATH_WORKS: Record<number, string[]> = { 0: ['UL-104', 'SIG-102', 'MAN-004'], 2: ['LC-105', 'SIG-112'] };

/** The photograph beside his name at the top: Adrian at the bench (H14: "I don't see my photos"). */
export const ABOUT_PORTRAIT: AboutPicture = { image: 'adriancreation_onklg1', alt: 'Adrian Rasmussen in the creation process' };

/** The live page's pull quote after Creation as Practice. */
export const ABOUT_PULL = 'By expressing what is true for me, perhaps others feel permission to do the same.';

/** The live page's typographic dividers, keyed by the section they follow. */
export const ABOUT_GLYPHS: Record<string, string> = { intro: '&', path: '§' };

export const ABOUT_CLOSE = 'The Writings hold more. The philosophy behind the work. The glowing crystal. The geometry. The path from formless to form.';

export const ABOUT_SECTIONS: Array<{ id: string; title: string; label: string; look: AboutLook; picture?: AboutPicture; pictureFirst?: boolean; link?: { to: string; label: string }; paragraphs: string[] }> = [
  {
    id: 'intro',
    title: 'Technician of the Sacred',
    label: 'Intro',
    look: 'hero',
    paragraphs: [
      'I create art and spaces of presence and connection. Multidimensional wooden sculptures with original paintings, light, and crystals. Jewelry. Oracle cards. Tea houses. Stages. Immersive installations you can walk into.',
      "Some pieces are intimate enough to hold. Others transform entire environments. They've found their way into homes and spaces across dozens of countries. I work globally, with each piece shaped through conversation, place, and presence.",
      'The art is not the point. The connection between people is the point. The art holds a space which all of us rest inside. It is there as a confirmation, as a feeling, as a recognition.',
    ],
  },
  {
    id: 'root',
    title: 'The Root',
    label: 'The Root',
    look: 'beside',
    picture: { image: 'path_x92l78', alt: 'Adrian Rasmussen portrait' },
    paragraphs: [
      'In my earliest years of school, I sat with the founder of Mount Madonna who had taken a vow of silence. He was from India but had decided to bring his wisdom to the West. People still flew from India to see him.',
      'I had the opportunity to ask questions. He would respond on a chalkboard. But the feeling of sitting next to him was enough. The feeling of being seen. The feeling of presence. Truth that comes through direct connection to the Divine was the only question that mattered. And there was no answer. Except to sit and enjoy the Divinity.',
      'Those years taught me the value of just being. Centered in yourself. Unconditionally being there with someone.',
      'This is what inspires me to create and what I wish for people to feel in the presence of my creations.',
    ],
  },
  {
    id: 'path',
    title: 'The Path',
    label: 'The Path',
    look: 'timeline',
    link: { to: '/creations', label: 'See the work' },
    paragraphs: [
      "I've been creating since before I can remember. Graffiti culture shaped my eye. I painted thousands of one-of-a-kind hats, moved to canvas, and followed the work wherever it led. Then I discovered laser cutting and everything started to come together. Painting, digital design, airbrush, lapidary, jewelry, 3D printing. Many skills becoming one expression.",
      'My tea journey came early. My father introduced it when I was young, and it never left. In 2009, I began exploring Asia. China, Japan, Thailand, Taiwan. Learning from guides. Qigong, Tai Chi, meditation, tea ceremony. The tea and the art have always effortlessly intertwined in creating spaces to experience communion.',
      'Along the way, I discovered new tools. LEDs, airbrushing, projection mapping. I set up several studios across different places. The forms keep evolving. The intention stays the same. Art is the journey, bringing the formless into form in communion with something bigger than any one.',
      "Wherever I go, the same thing happens. Creatives gather. Spaces get built. People start creating together. That's been true since 2002 and it's true now.",
    ],
  },
  {
    id: 'connection',
    title: 'Connection',
    label: 'Connection',
    look: 'dark-beside',
    picture: { image: '2023-04-11_IMG_2242_tcujw8', alt: 'Gathering and connection' },
    link: { to: '/commission', label: 'Begin a conversation' },
    paragraphs: [
      'Bringing people together in cocreation has always inspired me.',
      'In Santa Cruz, I co-founded the Hide Gallery, which won Best Art Gallery. I helped launch First Friday, which grew from a handful of galleries into something the whole city came out for. I worked with the city and ArtSpace to bring the Tannery Lofts into being, housing for artists. Burning Man festivals. The 150-foot stage for Arise. Ceremonies, parties, shows.',
      'Now I design tea houses and spaces where people can gather. The art, the space, the ceremony. All in service of what happens between people when presence is held. The tea and the art have always been intertwined. We sit in these spaces and connect to the elements, the room, the sounds, the sensations, the connection with all that is around us.',
    ],
  },
  {
    id: 'team',
    title: 'The Team',
    label: 'The Team',
    look: 'dark-centre',
    paragraphs: [
      "I don't work alone. Many have walked this path with me. Learning, discovering, creating. We work hand in hand to bring these arts into form and share them with the planet.",
      'A family from different origins. One mother. Earth.',
    ],
  },
  {
    id: 'practice',
    title: 'Creation as Practice',
    label: 'Practice',
    look: 'beside',
    picture: { image: 'Untitled_eidlbn', alt: 'Personal commission piece by Adrian Rasmussen' },
    pictureFirst: true,
    paragraphs: [
      'Creating is how I grow. My inner journey. A celebration of creation itself.',
      'Through the process of creation I find deeper alignment with what is true to me. The more I create, the more authentic I become. And by expressing what is true for me, perhaps others feel permission to do the same.',
      'When my mind leaves during creation, something else arrives. A current. I let go as much as I can and trust in my skills to bring forth what wants to come through.',
    ],
  },
];
