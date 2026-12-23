import { WORDS_CARD_INK as INK } from '../../../data/v2/wordsCardInk';

/*
 * The card a guest can share after leaving their words on a piece's fire
 * (Adrian, 23 December 2026, G62: "Is it giving them social credit of how
 * profound it is what they're writing"). A story sized picture: the piece in
 * its glow, their words under it, their name, and the piece's name and the
 * address of its fire, so whoever sees it can find the piece. No count and no
 * score: the credit is being seen.
 */

const W = 1080;
const H = 1920;

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

function wrap(ctx: CanvasRenderingContext2D, text: string, width: number): string[] {
  const lines: string[] = [];
  for (const para of text.split(/\n+/)) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > width && line) { lines.push(line); line = word; } else line = next;
    }
    if (line) lines.push(line);
  }
  return lines;
}

export async function wordsCard(input: { art: string; title: string; words: string; name: string | null; address: string }): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  await document.fonts?.ready?.catch(() => undefined);
  ctx.fillStyle = INK.ground;
  ctx.fillRect(0, 0, W, H);

  // The glow the piece sits in: soft, with no edge.
  const glow = ctx.createRadialGradient(W / 2, 640, 40, W / 2, 640, 760);
  glow.addColorStop(0, `rgba(${INK.glow}, 0.34)`);
  glow.addColorStop(0.35, `rgba(${INK.glow}, 0.12)`);
  glow.addColorStop(1, `rgba(${INK.glow}, 0)`);
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  const image = await loadImage(input.art);
  if (image) {
    // The piece's true shape (never stretched), at most 620 px across.
    const scale = Math.min(620 / image.naturalWidth, 620 / image.naturalHeight);
    const w = image.naturalWidth * scale;
    const h = image.naturalHeight * scale;
    ctx.drawImage(image, (W - w) / 2, 640 - h / 2, w, h);
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = INK.ink;
  let size = 58;
  let lines: string[] = [];
  for (; size >= 34; size -= 4) {
    ctx.font = `italic ${size}px Lora, Georgia, serif`;
    lines = wrap(ctx, `“${input.words.trim()}”`, 860);
    if (lines.length * size * 1.45 <= 620) break;
  }
  const maxLines = Math.floor(620 / (size * 1.45));
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines);
    lines[maxLines - 1] = `${lines[maxLines - 1].replace(/[.,;:\s]+$/, '')}…`;
  }
  let y = 1100 + size;
  for (const line of lines) { ctx.fillText(line, W / 2, y); y += size * 1.45; }

  if (input.name) {
    ctx.fillStyle = INK.quiet;
    ctx.font = '34px Lora, Georgia, serif';
    ctx.fillText(input.name, W / 2, y + 30);
  }

  ctx.fillStyle = INK.title;
  ctx.font = '300 44px Jost, "Helvetica Neue", sans-serif';
  ctx.fillText(input.title.toUpperCase().split('').join('\u200A'), W / 2, 1790);
  ctx.fillStyle = INK.quiet;
  ctx.font = '28px Karla, "Helvetica Neue", sans-serif';
  ctx.fillText(input.address.replace(/^https?:\/\//, ''), W / 2, 1846);

  return new Promise((resolve) => canvas.toBlob((blob) => resolve(blob), 'image/jpeg', 0.92));
}
