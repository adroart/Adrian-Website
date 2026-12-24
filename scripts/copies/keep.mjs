/** What stays and what goes. Pure rules, tested in tests/safe-copies.test.ts. */

/** The dated database copies worth keeping: the last 30 days, then one a month for a year, and always the newest. */
export function datesToKeep(dates, today) {
  const age = (date) => (Date.parse(today) - Date.parse(date)) / 86400000;
  const keep = new Set();
  const months = new Set();
  for (const date of [...dates].sort()) {
    if (age(date) < 30) keep.add(date);
    else if (age(date) < 366 && !months.has(date.slice(0, 7))) { keep.add(date); months.add(date.slice(0, 7)); }
  }
  // When nothing changed for a long time, the newest is old, and it is still today's.
  const newest = [...dates].sort().at(-1);
  if (newest) keep.add(newest);
  return keep;
}

export const GONE_DAYS = 30;

/**
 * Files that are no longer on the site. Each waits GONE_DAYS before it leaves
 * the copies too: long enough to notice a mistake, short enough that what
 * someone asked Adrian to erase does not live on here. When a large part of a
 * group vanishes at once, that is a fault and nothing is let go.
 */
export function settleGone(files, prefix, seen, today) {
  const held = Object.keys(files).filter((path) => path.startsWith(prefix));
  const gone = held.filter((path) => !seen.has(path));
  for (const path of held) if (seen.has(path) && files[path].gone) delete files[path].gone;
  const fresh = gone.filter((path) => !files[path].gone);
  if (fresh.length > 5 && fresh.length > held.length * 0.2) return { remove: [], alarm: true };
  for (const path of fresh) files[path].gone = today;
  return {
    alarm: false,
    remove: gone.filter((path) => (Date.parse(today) - Date.parse(files[path].gone)) / 86400000 >= GONE_DAYS),
  };
}

const EXTENSIONS = {
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif', 'image/svg+xml': 'svg',
  'image/heic': 'heic', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a',
  'audio/wav': 'wav', 'audio/x-wav': 'wav', 'text/vtt': 'vtt', 'application/json': 'json', 'application/pdf': 'pdf',
};

/**
 * Where an open file sits in the folder. Most pictures are stored without an
 * ending, and a computer does not know how to open such a file, so it gets one.
 */
export function openPath(group, { key, type }) {
  const known = /\.[a-z0-9]{2,5}$/i.test(key);
  const ending = EXTENSIONS[String(type).split(';')[0].trim().toLowerCase()];
  const clean = key.split('/').map((part) => part.replace(/[\0-\x1f\\:*?"<>|]/g, '_').replace(/^\.+$/, '_').replace(/[. ]$/, '_') || '_').join('/');
  return `${group}/${clean}${!known && ending ? `.${ending}` : ''}`;
}
