/**
 * The placeholder kit (backlog ticket 0.2). One seed makes one complete fake
 * piece: a take-apart stack, the three lights, an eight frame lamp ring, close
 * ups and a text story, every picture an SVG drawn from the random layers.
 * Nothing here is Adrian's art (Adrian, 15 December: "You can do some random
 * SVG, you don't have to use my art").
 *
 * Every space can be built and approved on this kit before real content
 * arrives. It never reaches the public site: `placeholderExperience` returns
 * nothing unless the caller is on the preview, and every picture carries the
 * word PLACEHOLDER drawn into it.
 */
import { randomLayers } from '../../components/v2/piece/dissection/randomLayers';
import type { WorkExperience } from './experience';

export const RING_CLOCKS = ['12:00', '1:30', '3:00', '4:30', '6:00', '7:30', '9:00', '10:30'] as const;

type Light = { ground: string; ink: string[]; shadow: string; glow?: string };

const LIGHTS: Record<'day' | 'evening' | 'lit', Light> = {
  day: { ground: '#efe6d6', ink: ['#8a6a44', '#a98458', '#c19a68', '#d8b47e', '#b98a52', '#e6c48e', '#9c7448'], shadow: 'rgba(40,28,16,0.28)' },
  evening: { ground: '#4a3626', ink: ['#5b412a', '#76553a', '#8f6a46', '#a97f52', '#7d5a3a', '#b88d5c', '#684a30'], shadow: 'rgba(10,6,2,0.45)' },
  lit: { ground: '#120d09', ink: ['#2a1e14', '#3a2a1b', '#4b3622', '#5d432a', '#463220', '#6f5032', '#34261a'], shadow: 'rgba(0,0,0,0.6)', glow: '#e8b864' },
};

const f = (n: number) => n.toFixed(2);

function stamp(text: string, dark: boolean): string {
  const c = dark ? '#e9dcc6' : '#3a2a1b';
  return `<text x="50" y="97" text-anchor="middle" font-family="Karla, sans-serif" font-size="3" letter-spacing="0.6" fill="${c}">${text}</text>`;
}

/** The whole piece, closed, under one light, with its shadow thrown from `angle` (radians, 0 = from the right). */
function pieceSvg(seed: string, light: Light, angle: number, label: string): string {
  const set = randomLayers(seed);
  const dx = -Math.cos(angle) * 1.6;
  const dy = Math.sin(angle) * 1.6;
  const layers = set.layers
    .map((l, i) => {
      const fill = light.ink[i % light.ink.length];
      const glow = light.glow && i === set.layers.length - 1 ? ` style="filter:drop-shadow(0 0 3px ${light.glow})"` : '';
      return `<path d="${l.svgPath}" fill="${light.shadow}" fill-rule="evenodd" transform="translate(${f(dx * (i + 1) * 0.4)} ${f(dy * (i + 1) * 0.4)})"/><path d="${l.svgPath}" fill="${fill}" fill-rule="evenodd"${glow}/>`;
    })
    .join('');
  const dark = light.ground !== LIGHTS.day.ground;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="1600" height="1600"><rect width="100" height="100" fill="${light.ground}"/>${layers}${stamp(`PLACEHOLDER · ${label}`, dark)}</svg>`;
}

/** One layer on its own, flat, as the softened layer picture the browser gets. */
function layerSvg(path: string, fill: string, n: number, of: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="1600" height="1600"><path d="${path}" fill="${fill}" fill-rule="evenodd"/>${stamp(`PLACEHOLDER · LAYER ${n} OF ${of}`, false)}</svg>`;
}

/** A close up: a crop of the day picture, scaled up, at a stable spot. */
function closeSvg(seed: string, kind: string, k: number): string {
  const day = pieceSvg(seed, LIGHTS.day, Math.PI * 0.75, kind.toUpperCase());
  const inner = day.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  const x = 20 + k * 18;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${x} 24 24" width="1600" height="1600">${inner}${stamp(`PLACEHOLDER · ${kind.toUpperCase()}`, false).replace('x="50" y="97"', `x="${x + 12}" y="${x + 23}"`).replace('font-size="3"', 'font-size="1"')}</svg>`;
}

export interface PlaceholderKit {
  /** File name (inside the kit folder) to SVG text. */
  files: Record<string, string>;
  /** The fake record, with every picture under `base`. */
  experience: WorkExperience;
  /** A text story, as the story slot reads it. */
  story: { id: string; kind: 'text'; title: string; text: string };
}

export function makePlaceholderKit(seed: string, base = `/v2-placeholder/${seed}`): PlaceholderKit {
  const set = randomLayers(seed);
  const files: Record<string, string> = {};
  const at = (name: string) => `${base}/${name}`;

  files['day.svg'] = pieceSvg(seed, LIGHTS.day, Math.PI * 0.75, 'DAY');
  files['evening.svg'] = pieceSvg(seed, LIGHTS.evening, Math.PI * 0.9, 'EVENING');
  files['lit.svg'] = pieceSvg(seed, LIGHTS.lit, Math.PI * 0.5, 'LIT');
  RING_CLOCKS.forEach((clock, i) => {
    // 12:00 throws light from above; each step is 45 degrees clockwise.
    files[`ring-${i + 1}.svg`] = pieceSvg(seed, LIGHTS.day, Math.PI / 2 - (i * Math.PI) / 4, `LAMP ${clock}`);
  });
  const stack = set.layers.map((l, i) => {
    const name = `layer-${String(i + 1).padStart(2, '0')}.svg`;
    files[name] = layerSvg(l.svgPath ?? '', LIGHTS.day.ink[i % LIGHTS.day.ink.length], i + 1, set.layers.length);
    return { n: i + 1, image: at(name), name: l.name, material: 'Placeholder', thicknessMm: 5, gapMm: 2 };
  });
  const kinds = ['grain', 'detail', 'signature'] as const;
  kinds.forEach((k, i) => {
    files[`close-${k}.svg`] = closeSvg(seed, k, i);
  });
  (['together', 'separating', 'open', 'forward', 'back'] as const).forEach((m) => {
    files[`still-${m}.svg`] = pieceSvg(seed, LIGHTS.day, Math.PI * 0.75, m.toUpperCase());
  });

  const experience: WorkExperience = {
    workId: `placeholder-${seed}`,
    physical: { '58 cm': { widthCm: 58, heightCm: 58, depthCm: 4 } },
    drawing: at('layer-01.svg'),
    layers: {
      size: '58 cm',
      stills: {
        together: at('still-together.svg'),
        separating: at('still-separating.svg'),
        open: at('still-open.svg'),
        forward: at('still-forward.svg'),
        back: at('still-back.svg'),
      },
      stack,
      approvedBy: 'Adrian',
      approvedOn: 'placeholder',
    },
    light: {
      size: '58 cm',
      moods: { day: at('day.svg'), evening: at('evening.svg'), lit: at('lit.svg') },
      ring: RING_CLOCKS.map((clock, i) => ({ clock, src: at(`ring-${i + 1}.svg`) })),
    },
    closeups: kinds.map((k) => ({ kind: k, src: at(`close-${k}.svg`), line: `Placeholder ${k} close up.` })),
    storyIds: [`placeholder-story-${seed}`],
    roomDefaultSize: '58 cm',
  };

  return {
    files,
    experience,
    story: {
      id: `placeholder-story-${seed}`,
      kind: 'text',
      title: 'Placeholder story',
      text: 'This is where the story of the piece is told, in film, voice or words. It is a placeholder until a real story is made.',
    },
  };
}

/** The kit for the preview only. On the public site this is always undefined. */
export function placeholderExperience(seed: string, preview: boolean): PlaceholderKit | undefined {
  return preview ? makePlaceholderKit(seed) : undefined;
}
