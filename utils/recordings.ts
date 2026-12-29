/**
 * A voice or a film chosen in Studio, looked at in the browser before it is
 * sent: that it is the kind of file every phone and computer plays, and how
 * long it is. It is sent as it is, in parts; nothing is made smaller.
 */
import { RECORDING_MAX_BYTES, RECORDING_PART_BYTES, beginsAsRecording, type Recording, type RecordingKind } from './pieceStories';

/** The part of an MP4 that says what is inside it, or null when it has none. */
async function contents(file: Blob): Promise<Uint8Array | null> {
  let at = 0;
  while (at + 8 <= file.size) {
    const head = new DataView(await file.slice(at, at + 16).arrayBuffer());
    let size = head.getUint32(0);
    const name = String.fromCharCode(head.getUint8(4), head.getUint8(5), head.getUint8(6), head.getUint8(7));
    if (size === 1 && head.byteLength >= 16) size = Number(head.getBigUint64(8));
    if (size === 0) size = file.size - at;
    if (size < 8) return null;
    if (name === 'moov') return new Uint8Array(await file.slice(at, at + size).arrayBuffer());
    at += size;
  }
  return null;
}

/** Its length in whole seconds, as the file says it in its "mvhd" part. */
function secondsOf(inside: Uint8Array): number {
  const view = new DataView(inside.buffer, inside.byteOffset, inside.byteLength);
  for (let at = 8; at + 8 <= view.byteLength;) {
    const size = view.getUint32(at);
    if (view.getUint32(at + 4) === 0x6d766864) {
      const long = view.getUint8(at + 8) === 1;
      const scale = view.getUint32(at + (long ? 28 : 20));
      const length = long ? Number(view.getBigUint64(at + 32)) : view.getUint32(at + 24);
      return scale > 0 && length > 0 ? Math.max(1, Math.round(length / scale)) : 0;
    }
    if (size < 8) return 0;
    at += size;
  }
  return 0;
}

/** How long it is, or what keeps it from playing everywhere, as one of the codes Studio has words for. */
export async function lookInside(file: Blob, kind: RecordingKind): Promise<{ seconds: number } | { problem: string }> {
  const problem = await whyNot(file, kind);
  if (typeof problem === 'string') return { problem };
  const seconds = secondsOf(problem);
  return seconds ? { seconds } : { problem: 'recording_unreadable' };
}

async function whyNot(file: Blob, kind: RecordingKind): Promise<string | Uint8Array> {
  if (file.size > RECORDING_MAX_BYTES) return 'recording_too_large';
  if (!beginsAsRecording(new Uint8Array(await file.slice(0, 12).arrayBuffer()))) return kind === 'film' ? 'not_a_film' : 'not_a_voice';
  const inside = await contents(file);
  if (!inside) return 'recording_unreadable';
  const holds = (code: string) => {
    for (let i = inside.indexOf(code.charCodeAt(0)); i !== -1; i = inside.indexOf(code.charCodeAt(0), i + 1)) {
      if (inside[i + 1] === code.charCodeAt(1) && inside[i + 2] === code.charCodeAt(2) && inside[i + 3] === code.charCodeAt(3)) return true;
    }
    return false;
  };
  if (kind === 'film') return holds('avc1') || holds('avc3') ? inside : holds('hvc1') || holds('hev1') ? 'film_iphone_only' : 'not_a_film';
  return holds('mp4a') ? inside : holds('alac') ? 'voice_lossless' : 'not_a_voice';
}

async function ask(query: Record<string, string>, body?: BodyInit) {
  const response = await fetch(`/api/admin/piece-stories/recording?${new URLSearchParams(query)}`, { method: 'POST', credentials: 'include', body });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data?.ok) throw new Error(typeof data?.error === 'string' ? data.error : 'recording_not_sent');
  return data;
}

/** One part again, twice at most, when the connection drops: a phone on the move. */
async function askAgain(query: Record<string, string>, body: Blob) {
  for (let tries = 1; ; tries += 1) {
    try { return await ask(query, body); } catch (caught) {
      const known = caught instanceof Error && ['unauthorized', 'not_a_recording', 'recording_too_large'].includes(caught.message);
      if (known || tries === 3) throw caught;
      await new Promise((resolve) => { setTimeout(resolve, tries * 1500); });
    }
  }
}

export async function addRecording(file: File, kind: RecordingKind, onPart: (share: number) => void): Promise<Recording> {
  const found = await lookInside(file, kind);
  if ('problem' in found) throw new Error(found.problem);
  const { seconds } = found;
  const id = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
  const { upload } = await ask({ id, kind, step: 'begin' });
  const parts: Array<{ partNumber: number; etag: string }> = [];
  for (let at = 0; at < file.size; at += RECORDING_PART_BYTES) {
    const partNumber = parts.length + 1;
    const { etag } = await askAgain({ id, kind, step: 'part', upload, part: String(partNumber) }, file.slice(at, at + RECORDING_PART_BYTES));
    parts.push({ partNumber, etag });
    onPart(Math.min(1, (at + RECORDING_PART_BYTES) / file.size));
  }
  await ask({ id, kind, step: 'finish', upload }, JSON.stringify({ parts }));
  return { id, seconds, said: '' };
}
