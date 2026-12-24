import React, { useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';

import { LASTING_LINE } from '../../../data/v2/lastingLine';
import { dayOf, newAdditionKey, type AddedWords } from '../../../utils/yourWords';

/*
 * Words stay as they were left; their writer can write on under them, each
 * addition with its own day (Adrian, 24 December 2026: "they cannot remove it,
 * but they can add to it... This is a living ledger"; canon/rulings.md G78).
 * One look wherever words are read: the fire, the wall, the globe's guest
 * book, the dream board, the garden, and Your words. Plain labels only.
 */
export const ADDED = {
  on: (day: string) => `Added ${day}`,
  add: 'Add to this',
  field: 'Write on',
  place: 'Add it',
  cancel: 'Cancel',
  yours: 'Your words',
};

/** What was added, oldest first. With `newest`, only the last few, for a card that opens in full. */
export const AddedList: React.FC<{
  added?: AddedWords[];
  newest?: number;
  wordsClass?: string;
  /** what whoever looks after the fire may do with one of them */
  foot?: (more: AddedWords) => React.ReactNode;
}> = ({ added, newest, wordsClass = 'v2-glass-words', foot }) => {
  if (!added?.length) return null;
  const shown = newest ? added.slice(-newest) : added;
  return (
    <ol className="v2-added" data-words-added>
      {shown.map((more) => (
        <li key={more.id} data-added={more.id}>
          <p className="v2-glass-when"><time dateTime={more.createdAt}>{ADDED.on(dayOf(more.createdAt))}</time></p>
          <p className={wordsClass}>{more.body}</p>
          {foot?.(more)}
        </li>
      ))}
    </ol>
  );
};

/** "Add to this", under a person's own words. It opens an empty field: what is there is never put in it. */
export const WriteOn: React.FC<{
  /** null when it landed, else what to say */
  onAdd: (body: string, key: string) => Promise<string | null>;
  max?: number;
  /** also offer the way to everything they wrote */
  all?: boolean;
  /** private words: their keeper can still have them destroyed, so the lasting line is not for them (G76, G77) */
  privately?: boolean;
}> = ({ onAdd, max = 2000, all = false, privately = false }) => {
  const field = useId();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  // The same words sent twice are one addition; other words are another.
  const attempt = useRef({ body: '', key: '' });
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const words = body.trim();
    if (!words || busy) return;
    if (attempt.current.body !== words) attempt.current = { body: words, key: newAdditionKey() };
    setBusy(true);
    const failed = await onAdd(words, attempt.current.key);
    setBusy(false);
    setSaid(failed);
    if (!failed) { setBody(''); setOpen(false); attempt.current = { body: '', key: '' }; }
  };
  if (!open) {
    return (
      <div className="flex flex-wrap items-baseline gap-x-5 gap-y-1">
        <button type="button" className="v2-glass-way" onClick={() => setOpen(true)} data-write-on>{ADDED.add}</button>
        {all && <Link to="/words" className="v2-glass-way" data-all-your-words>{ADDED.yours}</Link>}
      </div>
    );
  }
  return (
    <form onSubmit={send} className="v2-letter" data-write-on-form>
      {LASTING_LINE && !privately && <p className="v2-glass-when" data-lasting-line>{LASTING_LINE}</p>}
      <label className="sr-only" htmlFor={field}>{ADDED.field}</label>
      <textarea id={field} value={body} onChange={(e) => setBody(e.target.value)} maxLength={max} rows={4} placeholder={ADDED.field} autoFocus className="v2-found-field" />
      {said && <p className="v2-glass-when" role="alert">{said}</p>}
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <button type="submit" className="v2-found-place" disabled={busy || !body.trim()}>{ADDED.place}</button>
        <button type="button" className="v2-glass-way" onClick={() => { setOpen(false); setSaid(null); }}>{ADDED.cancel}</button>
      </div>
    </form>
  );
};
