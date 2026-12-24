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
import { ABOUT_PORTRAIT } from './about';
import { EXPERIENCES } from './experience';
import { SPACES_WORK } from './spaces';
import { V2_LAUNCHED, v2On } from '../../utils/v2/launch';

export interface V2RouteMeta {
  /** Without a leading slash, e.g. "gallery". */
  path: string;
  title: string;
  description: string;
  priority: string;
  /** The picture a shared link shows: a media id, or a file of this site starting with "/". Without one, the home picture. */
  image?: string;
  /** Leads straight on to another address, so it has a head for shared links but no sitemap line. */
  passage?: boolean;
}

const SUFFIX = ' | Adrian Rasmussen';

/** Adrian at work, the still under the opening film (H14). */
const STUDIO_PICTURE = '/v2/film/opening/studio-adrian.jpg';
/** The photographs at the top of the two commission doors (components/v2/commission/doors.ts). */
const DOOR_PICTURES = { spaces: '72CAF335-30B9-412C-9FB7-6F92BA637FF8_lb9gzp', personal: 'adriancreation_onklg1' };
/** The work Spaces hangs first. */
const SPACES_PICTURE = FULL_ARCHIVE.find((a) => a.id === SPACES_WORK)?.coverImage;

/**
 * Pages the live site has too, whose version 2 page says something else. In a
 * version 2 build these replace the old heads (scripts/prerender-meta.ts);
 * their sitemap lines are unchanged. The words are each page's own useMetaTags;
 * the launch rehearsal fails when the two drift apart.
 */
export const V2_HEADS: Omit<V2RouteMeta, 'priority'>[] = [
  { path: '', title: 'Adrian Rasmussen | Multidimensional art', description: 'Original multi-dimensional wooden sculptures by Adrian Rasmussen, layered by hand. See all works, commission a piece, or explore where the works live.', image: STUDIO_PICTURE },
  { path: 'creations', title: `All works${SUFFIX}`, description: 'Original multi-dimensional wooden sculptures by Adrian Rasmussen. Wander all works, or see every work with filters for series, size and what is available now.' },
  { path: 'about', title: `About${SUFFIX}`, description: 'Adrian Rasmussen, Technician of the Sacred. Multidimensional wooden sculptures, installations and spaces, made by hand in Bali.', image: ABOUT_PORTRAIT.image },
  { path: 'writings', title: `Writings${SUFFIX}`, description: 'Writings by Adrian Rasmussen: living knowledge, the stories beneath each body of work, the practice and the path.' },
];

const STATIC: V2RouteMeta[] = [
  { path: 'gallery', title: `Spaces${SUFFIX}`, description: 'Works by Adrian Rasmussen placed at true size in rooms and outdoor places: living rooms, bedrooms, a tea house, a terrace, a garden wall.', priority: '0.8', image: SPACES_PICTURE, passage: true },
  { path: 'making', title: `Coming into form${SUFFIX}`, description: 'How Adrian Rasmussen makes a piece by hand: drawn, cut, painted, assembled and lit, in the studio in Bali.', priority: '0.8', image: '/v2/film/making/painting.jpg' },
  { path: 'studio', title: `Studio${SUFFIX}`, description: 'The studio of Adrian Rasmussen: how each piece comes into form, his writings, and the artist.', priority: '0.8', image: STUDIO_PICTURE },
  { path: 'atlas', title: `The Atlas${SUFFIX}`, description: 'Where the works of Adrian Rasmussen live: a globe with one light for each placed work, at city level, and the studio in Bali.', priority: '0.8' },
  { path: 'commission', title: `Commission a piece${SUFFIX}`, description: 'Commission Adrian Rasmussen: installations, public, architectural and sculptural work for businesses and public places, or artworks, fine art and visionary pieces in the size you choose. Every piece begins with a conversation.', priority: '0.9', image: DOOR_PICTURES.spaces },
  { path: 'commission/spaces', title: `Installations${SUFFIX}`, description: 'Adrian Rasmussen makes installations, sculptural and structural work for businesses and public places: tea houses, stages, immersive spaces. Tell him about the place.', priority: '0.8', image: DOOR_PICTURES.spaces },
  { path: 'commission/personal', title: `Artworks${SUFFIX}`, description: 'Commission a visionary piece from Adrian Rasmussen in the size you choose, made and painted by hand from a conversation about what it should hold.', priority: '0.8', image: DOOR_PICTURES.personal },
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
        image: art.coverImage,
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
