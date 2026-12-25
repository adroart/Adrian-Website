/**
 * What earlier keepers left with the piece, for whoever looks after it now
 * (canon/rulings.md G76): their journal and the answers they kept, each one
 * opening in full. Every keeper's time stands apart, and no name is shown.
 *
 * Only a kept answer can be let shine, and only by the keeper reading it. A
 * page of a journal has no public place to shine in, so it can only be read.
 */
import React, { useEffect, useMemo, useState } from 'react';
import type { PassedWords, PieceLive } from './live';
import { PLACEHOLDERS } from './copy';
import { InheritReading, SHINING_STATUS } from './inheritRead';
import { KEEP } from './keepIt/copy';
import { errorCopy } from './RecordEntries';
import { C, F } from './tokens';
import { Eyebrow, RoomBody } from './ui';

export const PASSED_ROW = 'Passed to you with the piece';
PLACEHOLDERS.add(PASSED_ROW);
/* words the history and garden rooms already use */
const KEPT_NOTE = 'kept with the piece';

const dateOf = (iso: string) => {
  const at = new Date(iso);
  return Number.isNaN(at.getTime()) ? '' : at.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
};

/** The words of each keeper's time, the latest first, told apart by when the piece moved. */
export function passedByTime(words: PassedWords[], movedAt: string[]): { id: string; span: string; words: PassedWords[] }[] {
  const moves = movedAt.map((at) => Date.parse(at)).filter(Number.isFinite).sort((a, b) => a - b);
  const times = new Map<number, PassedWords[]>();
  for (const entry of [...words].sort((a, b) => Date.parse(b.writtenAt) - Date.parse(a.writtenAt))) {
    const time = moves.filter((move) => move <= Date.parse(entry.writtenAt)).length;
    times.set(time, [...(times.get(time) ?? []), entry]);
  }
  return [...times].sort(([a], [b]) => b - a).map(([time, entries]) => {
    const last = new Date(entries[0].writtenAt).getFullYear();
    const first = new Date(entries[entries.length - 1].writtenAt).getFullYear();
    return { id: String(time), span: first === last ? String(first) : `${first} to ${last}`, words: entries };
  });
}

export const PassedRoom: React.FC<{
  live: PieceLive;
  onChrome?: (override: { backLabel: string; onBack: () => void } | null) => void;
}> = ({ live, onChrome }) => {
  const words = live.passed ?? [];
  const [openId, setOpenId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [shone, setShone] = useState<string[]>([]);
  const open = words.find((entry) => entry.id === openId) ?? null;
  useEffect(() => {
    onChrome?.(openId ? { backLabel: 'Back', onBack: () => { setOpenId(null); setMessage(null); } } : null);
  }, [openId, onChrome]);

  const lineage = live.lineage.status === 'ready' && live.lineage.data.kind === 'ok' ? live.lineage.data : null;
  const times = useMemo(
    () => passedByTime(words, (lineage?.events ?? []).filter((event) => event.eventType === 'transferred').map((event) => event.eventAt)),
    [words, lineage],
  );

  const shines = (entry: PassedWords) => entry.home === 'shine' || shone.includes(entry.id);
  const letShine = async (id: string) => {
    setMessage(null);
    const refused = await live.letPassedShine?.(id);
    if (refused) setMessage(errorCopy[refused] ?? KEEP.unreachable);
    else setShone((all) => [...all, id]);
  };

  if (open) {
    return (
      <InheritReading
        key={open.id}
        writing={{
          title: open.question ?? dateOf(open.writtenAt),
          year: open.question ? dateOf(open.writtenAt) : '',
          status: KEPT_NOTE,
          paragraphs: [open.body, ...open.added].flatMap((text) => text.split(/\n+/)).filter((text) => text.trim()),
        }}
        shining={shines(open)}
        onShine={open.question && live.letPassedShine ? () => void letShine(open.id) : undefined}
        message={message}
      />
    );
  }

  return (
    <RoomBody top={22}>
      {times.map((time) => (
        <section key={time.id} data-passed-time={time.span} style={{ paddingBottom: 20 }}>
          <Eyebrow>{time.span}</Eyebrow>
          {time.words.map((entry) => (
            <button
              key={entry.id}
              type="button"
              className="collector-open-entry"
              data-passed-words
              onClick={() => setOpenId(entry.id)}
              style={{
                display: 'block', width: '100%', textAlign: 'left', background: 'none', border: 0,
                borderBottom: `1px solid ${C.hair}`, padding: '16px 0', cursor: 'pointer',
              }}
            >
              {entry.question && (
                <span style={{ display: 'block', paddingBottom: 6, fontFamily: F.body, fontSize: 'var(--text-meta)', lineHeight: 1.4, color: C.inkQuiet }}>
                  {entry.question}
                </span>
              )}
              <span
                className="collector-open-entry-text"
                style={{
                  display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 3, overflow: 'hidden', overflowWrap: 'anywhere',
                  fontFamily: F.display, fontWeight: 300, fontSize: 'var(--text-title-sm)', lineHeight: 1.36, color: C.inkWarm,
                }}
              >
                {entry.body}
              </span>
              <span style={{ display: 'block', paddingTop: 6, fontFamily: F.body, fontSize: 'var(--text-caption)', color: C.inkQuiet }}>
                {dateOf(entry.writtenAt)}{shines(entry) ? ` · ${SHINING_STATUS}` : ''}
              </span>
            </button>
          ))}
        </section>
      ))}
    </RoomBody>
  );
};
