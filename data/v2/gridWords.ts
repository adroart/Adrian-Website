/**
 * The grid, introduced on the piece page in Adrian's own words (ruling P25).
 * Both come word for word from todo/plans/collector-screen-wording.md: the
 * pillar paragraph ("Every screen's copy hangs off this paragraph") and the
 * line kept for the piece page. tests/v2-grid-words.test.ts holds them to it.
 * Never paraphrase; change them only in that document first.
 */
export const GRID_WORDS = {
  heading: 'Part of the Resonant Grid',
  line: 'Every piece Adrian has released into the world belongs to one living artwork. Each piece is a light. Each keeper feeds it.',
  pillar:
    'We are drawn to these pieces by resonance. The people who hold them are connected by something that cannot be spoken, and the globe is where that shows: a resonant grid across the planet, people who cherish what these pieces hold. Meaning is made by putting love into something. When you feed the fire, the fire grows. And everything placed inside a piece lives with it beyond any of our lives. What you choose to put in it, and why you brought it into your life, belongs to its whole story: whoever holds it hundreds of years from now inherits what you placed there. So give this process a minute. It will live with the piece forever.',
} as const;

/**
 * The grid told in four pictures (components/v2/foundation/FourMoments.tsx),
 * for someone who has never heard of it. Every line is cut from the two texts
 * above, never reworded; the same test holds each one to them.
 */
export const GRID_MOMENTS = {
  /** The locked headline of screen two in the same document. */
  title: 'The resonant grid',
  lead: 'Every piece Adrian has released into the world belongs to one living artwork.',
  piece: 'We are drawn to these pieces by resonance.',
  /** "And everything placed ..." with its "And" left off. */
  words: 'Everything placed inside a piece lives with it beyond any of our lives.',
  fire: 'When you feed the fire, the fire grows.',
  globe: 'Each piece is a light. Each keeper feeds it.',
} as const;
