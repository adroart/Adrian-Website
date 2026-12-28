import React, { useEffect, useRef, useState } from 'react';

import type { Artwork } from '../../../types';
import { cutoutFor } from '../../../data/v2/cutouts';
import { imageSrc } from '../../../utils/media';
import { LINK_PLACE, linkLabel } from '../../../utils/sharedLinks';
import type { AddedWords } from '../../../utils/yourWords';
import { AddedList } from '../words/Added';
import { whenSaid, type WallPost, type WallThread, type WallWriter } from '../../../utils/pieceWall';

/*
 * The guest book of a piece (Adrian, 23 December 2026, canon G67): "note cards
 * though that you could read more on depending how much they write... It's like
 * a guest book almost of the art piece and feeling the movement of it." From
 * ten looks he picked the fourth: the piece fills the room and drifts, and the
 * words rest on dark glass in front of it.
 *
 * One book, two places: where someone scans the piece (FireFound, WallPage)
 * and on the globe, where a piece's light opens it (AtlasBook).
 */

/** Drafted, not Adrian's words yet. */
export const BOOK = {
  read: 'Read on',
  close: 'Close',
  writeTo: (name: string) => (name === 'Someone' ? 'Write to them' : `Write to ${name}`),
  letter: 'Your letter',
  letterName: 'Your first name, if you like',
  letterFrom: 'Your email, so they can answer',
  letterNote: 'It goes straight to them, with your email so they can answer you. Nobody else sees it, and it is not kept here.',
  send: 'Send it',
  sent: 'It is on its way to them.',
  first: 'The first words it held',
  afar: 'from afar',
};

/** Sends a letter to whoever left these words; null when it went, else what to say. */
export type SendLetter = (postId: string, letter: { from: string; name: string; words: string; fax: string }) => Promise<string | null>;

/** The piece filling the room behind the words, held still, at its own proportions. */
export const PieceRoom: React.FC<{ art: Artwork; width?: number }> = ({ art, width = 2000 }) => {
  const small = cutoutFor(art);
  const full = art.coverImage ? imageSrc(art.coverImage, { w: width }) : small;
  const [failed, setFailed] = useState(false);
  const src = failed ? small : full;
  return (
    <span className="v2-room" aria-hidden="true" data-piece-room>
      {src && <img src={src} alt="" onError={() => setFailed(true)} />}
    </span>
  );
};

/** Who left the words, and the ways they chose to be reached. */
export const Signature: React.FC<{ writer: WallWriter; createdAt?: string; first?: boolean; /** where it was left, when that was Mandala Codes */ from?: WallPost['from']; onWrite?: () => void }> = ({ writer, createdAt, first, from, onWrite }) => (
  <div className="v2-glass-sign" data-wall-writer>
    {first && <p className="v2-glass-when" data-wall-first>{BOOK.first}</p>}
    <p className="v2-glass-who">
      <span className="v2-glass-name">{writer.name}</span>
      {createdAt && <span className="v2-glass-when">{whenSaid(createdAt)}{from && ' · mandalacodes.com'}{writer.afar && !from && ` · ${BOOK.afar}`}</span>}
    </p>
    {writer.about && <p className="v2-glass-when">{writer.about}</p>}
    {writer.openTo && <p className="v2-glass-when">{writer.openTo}</p>}
    {(writer.links.length > 0 || writer.letters || writer.tag) && (
      <ul className="v2-glass-ways" aria-label={`Where to find ${writer.name}`} data-wall-links>
        {/* a tag with no address behind it still says who they are */}
        {writer.tag && !writer.links.some((link) => linkLabel(link) === `@${writer.tag}`) && <li data-wall-tag>@{writer.tag}</li>}
        {writer.links.map((link) => (
          <li key={link.url} data-wall-tag={writer.tag && linkLabel(link) === `@${writer.tag}` ? true : undefined}>
            <a href={link.url} target="_blank" rel="noopener noreferrer nofollow ugc" title={LINK_PLACE[link.kind]} className="v2-glass-way">{linkLabel(link)}</a>
          </li>
        ))}
        {writer.letters && onWrite && <li><button type="button" className="v2-glass-way" onClick={onWrite} data-wall-write>{BOOK.writeTo(writer.name)}</button></li>}
      </ul>
    )}
  </div>
);

/** How many of the newest additions a card shows; the reader holds them all. */
const ON_CARD = 2;

/** A card of dark glass: the words, "Read on" when there is more, who left them. */
export const GlassCard: React.FC<{
  words: string;
  writer: WallWriter;
  createdAt?: string;
  first?: boolean;
  from?: WallPost['from'];
  added?: AddedWords[];
  /** under each addition, for whoever looks after the fire */
  addedFoot?: (more: AddedWords) => React.ReactNode;
  onRead?: () => void;
  onWrite?: () => void;
  children?: React.ReactNode;
}> = ({ words, writer, createdAt, first, from, added, addedFoot, onRead, onWrite, children }) => {
  const text = useRef<HTMLParagraphElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = text.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    const watch = new ResizeObserver(() => setMore(el.scrollHeight > el.clientHeight + 2));
    watch.observe(el);
    return () => watch.disconnect();
  }, [words]);
  return (
    <div className="v2-glass" data-glass-card>
      <p ref={text} className="v2-glass-words">{words}</p>
      {(more || (added?.length ?? 0) > ON_CARD) && onRead && <button type="button" className="v2-glass-way" onClick={onRead} data-glass-read aria-label={`${BOOK.read}, the words of ${writer.name}`}>{BOOK.read}</button>}
      <Signature writer={writer} createdAt={createdAt} first={first} from={from} onWrite={onWrite} />
      <AddedList added={added} newest={addedFoot ? undefined : ON_CARD} foot={addedFoot} />
      {children}
    </div>
  );
};

const Letter: React.FC<{ post: WallPost; onSend: SendLetter }> = ({ post, onSend }) => {
  const [letter, setLetter] = useState({ from: '', name: '', words: '', fax: '' });
  const [state, setState] = useState<'idle' | 'busy' | 'sent'>('idle');
  const [said, setSaid] = useState<string | null>(null);
  const put = (key: keyof typeof letter) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setLetter({ ...letter, [key]: e.target.value });
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setState('busy');
    const failed = await onSend(post.id, letter);
    setSaid(failed);
    setState(failed ? 'idle' : 'sent');
  };
  if (state === 'sent') return <p className="v2-glass-words" role="status">{BOOK.sent}</p>;
  return (
    <form className="v2-letter" onSubmit={send} data-letter>
      <p className="v2-glass-name">{BOOK.writeTo(post.writer.name)}</p>
      <label className="sr-only" htmlFor="letter-words">{BOOK.letter}</label>
      <textarea id="letter-words" required value={letter.words} onChange={put('words')} maxLength={2000} rows={5} placeholder={BOOK.letter} className="v2-found-field" autoFocus />
      <label className="sr-only" htmlFor="letter-from">{BOOK.letterFrom}</label>
      <input id="letter-from" type="email" required value={letter.from} onChange={put('from')} placeholder={BOOK.letterFrom} autoComplete="email" className="v2-found-input" />
      <label className="sr-only" htmlFor="letter-name">{BOOK.letterName}</label>
      <input id="letter-name" value={letter.name} onChange={put('name')} maxLength={40} placeholder={BOOK.letterName} autoComplete="given-name" className="v2-found-input" />
      {/* No person sees this field; a machine that fills it is quietly dropped. */}
      <input aria-hidden="true" tabIndex={-1} autoComplete="off" name="fax" value={letter.fax} onChange={put('fax')} className="v2-found-trap" />
      <p className="v2-glass-when">{BOOK.letterNote}</p>
      {said && <p className="v2-glass-when" role="alert">{said}</p>}
      <button type="submit" className="v2-found-place self-start" disabled={state === 'busy' || !letter.words.trim() || !letter.from.trim()}>{BOOK.send}</button>
    </form>
  );
};

/** What is open in the reader: the whole of what someone wrote, or a letter to them. */
export type Reading = { post: WallThread | WallPost; writing?: boolean } | null;

export const GuestReader: React.FC<{ reading: Reading; onClose: () => void; onSend: SendLetter }> = ({ reading, onClose, onSend }) => {
  const box = useRef<HTMLDialogElement>(null);
  const [writing, setWriting] = useState(false);
  const key = reading ? `${reading.post.id}:${reading.writing ? 1 : 0}` : null;
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    setWriting(Boolean(reading?.writing));
    if (reading && !el.open) el.showModal();
    if (!reading && el.open) el.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const post = reading?.post;
  const answers = post && 'answers' in post ? post.answers : [];
  return (
    <dialog ref={box} className="v2-reader" aria-label={post ? `The words of ${post.writer.name}` : undefined}
      onClose={onClose} onClick={(e) => { if (e.target === box.current) box.current?.close(); }} data-guest-reader>
      {post && (
        <div className="v2-reader-sheet">
          {writing
            ? <Letter key={post.id} post={post} onSend={onSend} />
            : (
              <>
                <p className="v2-glass-words">{post.body}</p>
                <Signature writer={post.writer} createdAt={post.createdAt} first={post.first} from={post.from} onWrite={() => setWriting(true)} />
                <AddedList added={post.added} />
                {answers.length > 0 && (
                  <ol className="v2-glass-answers">
                    {answers.map((a) => <li key={a.id}><p className="v2-glass-words">{a.body}</p><Signature writer={a.writer} createdAt={a.createdAt} /><AddedList added={a.added} /></li>)}
                  </ol>
                )}
              </>
            )}
          <button type="button" className="v2-glass-way" onClick={() => box.current?.close()} data-reader-close>{BOOK.close}</button>
        </div>
      )}
    </dialog>
  );
};
