/**
 * One byte range out of a file (RFC 9110, section 14). Safari on Mac and
 * iPhone asks for the first two bytes of a film before it plays it, and will
 * not play one that answers with the whole file instead.
 *
 * Returns { start, end } (both included), 'unsatisfiable', or null when the
 * header asks for nothing this serves (none, several ranges, another unit):
 * the whole file is the right answer then.
 */
export function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec((header ?? '').trim());
  if (!m || (!m[1] && !m[2])) return null;
  if (!m[1]) {
    const last = Number(m[2]);
    return last === 0 || size === 0 ? 'unsatisfiable' : { start: Math.max(0, size - last), end: size - 1 };
  }
  const start = Number(m[1]);
  const end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  if (m[2] && Number(m[2]) < start) return null;
  return start >= size ? 'unsatisfiable' : { start, end };
}
