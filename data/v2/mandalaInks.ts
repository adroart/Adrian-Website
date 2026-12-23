/**
 * The inks of the printed mandala codes (utils/mandalaQrLooks.ts). Like the
 * fire card's (fireCardInk.ts), they are printed on paper away from the site,
 * so each drawing carries its own colours rather than the site's CSS tokens.
 */
const PAPER = '#f4efe6';

export const MANDALA_INKS = {
  lit: { inks: ['#4a2206', '#2a1608', '#1c1009'], ground: '#f3d999', heartlight: '#fff6dc', glow: '#c98a35', night: '#14100c', seed: '#a86f2a' },
  colours: { inks: ['#8a2432', '#5b2a63', '#25356e', '#10454c'], ground: PAPER, wash: '#d8c6a4', seed: '#b39a6e' },
  lotus: { inks: ['#6b2014', '#4a2416', '#2b221b'], ground: PAPER, wash: '#dcb979', seed: '#b98a45' },
  still: { inks: ['#2b221b'], ground: PAPER, seed: '#a08a6c' },
  lace: { inks: ['#2b221b'], ground: PAPER, seed: '#b98a45' },
  woven: { inks: ['#6b2014', '#2b221b'], ground: PAPER, seed: '#b98a45' },
};
