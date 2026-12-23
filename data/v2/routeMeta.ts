/**
 * Heads for the version 2 routes that have no page on the live site yet
 * (backlog ticket BP5). The titles and descriptions are the ones each page sets
 * with useMetaTags, so a shared link shows the same words before and after the
 * page loads. Used by scripts/prerender-meta.ts and scripts/generate-sitemap.ts
 * only when version 2 is switched on for the build (VITE_ART_EXPERIENCE set, or
 * V2_LAUNCHED in utils/v2/launch.ts); until then the live build has neither the
 * pages nor their sitemap lines.
 */
import { FULL_ARCHIVE } from '../mockData';
import { pieceSlug } from '../../utils/pieceSlug';
import { displayTitle } from '../../components/v2/workDisplay';
import { EXPERIENCES } from './experience';
import { V2_LAUNCHED, v2On } from '../../utils/v2/launch';

export interface V2RouteMeta {
  /** Without a leading slash, e.g. "gallery". */
  path: string;
  title: string;
  description: string;
  priority: string;
}

const SUFFIX = ' | Adrian Rasmussen';

const STATIC: V2RouteMeta[] = [
  { path: 'gallery', title: `Spaces${SUFFIX}`, description: 'Works by Adrian Rasmussen placed at true size in rooms and outdoor places: living rooms, bedrooms, a tea house, a terrace, a garden wall.', priority: '0.8' },
  { path: 'making', title: `Coming into form${SUFFIX}`, description: 'How Adrian Rasmussen makes a piece by hand: drawn, cut, painted, assembled and lit, in the studio in Bali.', priority: '0.8' },
  { path: 'commission', title: `Commission a piece${SUFFIX}`, description: 'Commission Adrian Rasmussen: installations, public, architectural and sculptural work for businesses and public places, or artworks, fine art and visionary pieces in the size you choose. Every piece begins with a conversation.', priority: '0.9' },
  { path: 'commission/spaces', title: `Installations · commissions${SUFFIX}`, description: 'Adrian Rasmussen makes installations, sculptural and structural work for businesses and public places: tea houses, stages, immersive spaces. Tell him about the place.', priority: '0.8' },
  { path: 'commission/personal', title: `Artworks · commissions${SUFFIX}`, description: 'Commission a visionary piece from Adrian Rasmussen in the size you choose, made and painted by hand from a conversation about what it should hold.', priority: '0.8' },
];

/** One "in your room" page per piece that has a measured size to hang. */
function roomRoutes(): V2RouteMeta[] {
  return EXPERIENCES.filter((e) => e.physical)
    .map((e) => FULL_ARCHIVE.find((a) => a.id === e.workId))
    .filter((a): a is NonNullable<typeof a> => !!a)
    .map((art) => {
      const name = displayTitle(art);
      return {
        path: `room/${pieceSlug(art)}`,
        title: `${name} in your room${SUFFIX}`,
        description: `${name} by Adrian Rasmussen at its true size on a wall, placed to scale.`,
        priority: '0.6',
      };
    });
}

export function v2RouteMeta(): V2RouteMeta[] {
  return [...STATIC, ...roomRoutes()];
}

/** Whether a build includes the version 2 routes in its prerendered heads and sitemap. */
export function v2RoutesInBuild(env: Record<string, string | undefined> = process.env, launched: boolean = V2_LAUNCHED): boolean {
  return v2On(undefined, env.VITE_ART_EXPERIENCE, launched);
}
