/**
 * A caretaker's own links, client side (migration 062,
 * functions/api/_lib/collectorLinks.js for the rules).
 *
 * Adrian, 16 December 2026: the wall is "a place that people can connect.
 * They can share who they are. If they choose to, they can have their
 * Instagram." The reader keeps only https links of a known kind, at most
 * eight, and works out the short words each one shows as.
 */

export const SHARED_LINK_KINDS = ['website', 'instagram', 'x', 'facebook', 'tiktok', 'youtube', 'other'] as const;
export type SharedLinkKind = typeof SHARED_LINK_KINDS[number];
export type SharedLink = { kind: SharedLinkKind; url: string };
/**
 * A signature: the name, the links, and two short lines of their own (what
 * they do, what they are open to), each only when the writer chose to share.
 */
export type Signature = { name: string; links: SharedLink[]; about?: string; openTo?: string; tag?: string };

/** One short line of their own, or undefined. */
export function readLine(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() && value.length <= 160 ? value.trim() : undefined;
}

const NAMED: ReadonlySet<SharedLinkKind> = new Set(['instagram', 'x', 'facebook', 'tiktok', 'youtube']);

/** The place a link lives, in words, for a screen reader and the hover title. */
export const LINK_PLACE: Record<SharedLinkKind, string> = {
  website: 'Website',
  instagram: 'Instagram',
  x: 'X',
  facebook: 'Facebook',
  tiktok: 'TikTok',
  youtube: 'YouTube',
  other: 'Link',
};

export function readSharedLink(value: unknown): SharedLink | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  const kind = SHARED_LINK_KINDS.find((k) => k === v.kind);
  if (!kind || typeof v.url !== 'string' || v.url.length > 300) return null;
  try {
    const url = new URL(v.url);
    if (url.protocol !== 'https:' || url.username || url.password || url.port || !url.hostname.includes('.')) return null;
    return { kind, url: url.toString() };
  } catch {
    return null;
  }
}

export function readSharedLinks(value: unknown): SharedLink[] {
  if (!Array.isArray(value)) return [];
  return value.map(readSharedLink).filter((link): link is SharedLink => link !== null).slice(0, 8);
}

/** "@name" for a social place, the bare host for a website. */
export function linkLabel(link: SharedLink): string {
  try {
    const url = new URL(link.url);
    if (NAMED.has(link.kind)) {
      const first = url.pathname.split('/').filter(Boolean)[0] ?? '';
      const name = first.replace(/^@/, '');
      if (name) return `@${name}`;
    }
    return url.hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}
