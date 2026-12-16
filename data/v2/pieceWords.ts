/**
 * The sentence under a piece's status (canon/rulings.md P14: every piece is
 * one of a kind; a made-to-order piece is its own, the photograph an example;
 * someone who wants it exactly as shown is sent to a finished piece waiting
 * for its caretaker). PROPOSED wording, not yet approved by Adrian: change it
 * here only. "Ready" shows only with a counted original (S2).
 */
export const PIECE_WORDS = {
  status: 'proposed' as 'proposed' | 'approved',
  ready: "This is the exact piece you'll receive. One of a kind, painted by hand.",
  madeForYou: 'The piece shown is an example. Choose your size and colours, and Adrian paints yours by hand. It will be its own piece, never an exact copy.',
  /** The link from a made-to-order piece to finished pieces waiting for their caretaker. */
  seeReady: 'See finished pieces ready now',
};
