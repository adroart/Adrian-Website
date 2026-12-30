import React, { useCallback, useEffect, useId, useRef, useState } from 'react';

import { LASTING_LINE } from '../../../data/v2/lastingLine';
import { useAccount } from '../../../lib/account/useAccount';
import type { Artwork } from '../../../types';
import { guestToken } from '../../../utils/fireGuest';
import { leaveWords } from '../../../utils/leaveWords';
import { readPieceWall, toAnswer, whenSaid, type WallPost, type WallThread } from '../../../utils/pieceWall';

/*
 * The words side of a piece (Adrian, 30 December 2026, G89): "People can leave
 * messages on the exact piece and that is a layer that goes onto every piece...
 * But then on the physical piece, when they're in front of it." Both layers are
 * read here, side by side and never mixed. Only the one from anywhere is written
 * here; the other is written by scanning the code beside the piece (wall/).
 */

type Layer = 'here' | 'anywhere';
const LAYERS: Layer[] = ['here', 'anywhere'];

/** Labels, drafted; he approved the drawing that carried them, 30 December 2026. */
const WORDS = {
  here: { name: 'In front of it', line: 'Left by people who stood there and scanned its code.', empty: 'Nobody has left words in front of it yet.' },
  anywhere: { name: 'From anywhere', line: 'Left here, on this page.', empty: 'Nobody has left words here yet. Be the first.' },
  answer: 'Answer',
  answerTo: (name: string) => (name === 'Someone' ? 'Answer them' : `Answer ${name}`),
  first: 'Answer someone, then leave your own',
  own: 'Leave your own',
  field: 'A few words',
  name: 'Your first name, if you like',
  send: 'Send your answer',
  leave: 'Leave them',
  left: 'Your words are with the piece.',
  answered: 'Your answer is with their words. Now leave your own.',
  more: 'Show more',
  back: 'Back',
  unread: 'Its words could not be opened right now.',
  afar: 'from anywhere',
  codes: 'mandalacodes.com',
};

type Book = { posts: WallThread[]; next: string | null };

const Said: React.FC<{ post: WallPost; layer: Layer }> = ({ post, layer }) => (
  <>
    <p className="v2-words-body">{post.body}</p>
    {post.added?.map((more) => <p key={more.id} className="v2-words-body">{more.body}</p>)}
    <p className="v2-words-who">
      {[post.writer.name, whenSaid(post.createdAt), post.from && WORDS.codes, layer === 'here' && post.writer.afar && WORDS.afar].filter(Boolean).join(' · ')}
    </p>
  </>
);

const WordsSide: React.FC<{ art: Artwork }> = ({ art }) => {
  const account = useAccount();
  const fetchAuthed = useRef(account.fetchAuthed);
  fetchAuthed.current = account.fetchAuthed;
  const [books, setBooks] = useState<Record<Layer, Book> | 'loading' | 'failed'>('loading');
  const [shown, setShown] = useState<Layer>('here');
  const [answering, setAnswering] = useState<WallThread | null>(null);
  const [body, setBody] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const id = useId();

  const read = useCallback(async (layer: Layer, before?: string): Promise<Book | null> => {
    const guest = guestToken();
    const response = await fetchAuthed.current(`/api/wall/${encodeURIComponent(art.id)}?layer=${layer}${before ? `&before=${encodeURIComponent(before)}` : ''}`, {
      headers: { Accept: 'application/json', ...(guest ? { 'X-Fire-Guest': guest } : {}) },
    }).catch(() => null);
    const wall = response?.ok ? readPieceWall(await response.json().catch(() => null)) : null;
    return wall && { posts: wall.posts, next: wall.next };
  }, [art.id]);

  const refresh = useCallback(async () => {
    const [here, anywhere] = await Promise.all(LAYERS.map((layer) => read(layer)));
    return here && anywhere ? { here, anywhere } : null;
  }, [read]);

  useEffect(() => {
    let current = true;
    void refresh().then((found) => {
      if (!current) return;
      setBooks(found ?? 'failed');
      // On a phone one layer shows at a time: the one that holds words.
      if (found && !found.here.posts.length) setShown('anywhere');
    });
    return () => { current = false; };
  }, [refresh, account.isSignedIn]);

  const ready = typeof books === 'object' ? books : null;
  // They answer first; whoever they choose, or else the one who has waited longest.
  const waiting = ready ? toAnswer([...ready.here.posts, ...ready.anywhere.posts]) : null;

  const pick = (post: WallThread) => {
    setAnswering(post);
    setSaid(null);
    field.current?.focus();
  };

  const more = async (layer: Layer) => {
    if (!ready?.[layer].next) return;
    const next = await read(layer, ready[layer].next ?? undefined);
    if (next) setBooks({ ...ready, [layer]: { posts: [...ready[layer].posts, ...next.posts], next: next.next } });
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const to = answering ?? waiting;
    if (!body.trim() || busy) return;
    setBusy(true);
    const failed = await leaveWords(fetchAuthed.current, {
      book: to?.book ?? art.id, body, name, parentId: to?.id, here: false, signedIn: account.isSignedIn,
    });
    if (!failed) {
      setBody('');
      setAnswering(null);
      if (!to) setShown('anywhere');
      const found = await refresh();
      if (found) setBooks(found);
      setSaid(!to ? WORDS.left : waiting ? WORDS.answered : null);
    } else setSaid(failed);
    setBusy(false);
  };

  if (books === 'loading') return <div className="v2-words" aria-busy="true" data-words-side />;
  if (!ready) return <div className="v2-words" data-words-side><p className="v2-words-body" role="status">{WORDS.unread}</p></div>;

  const to = answering ?? waiting;
  return (
    <div className="v2-words" data-words-side>
      <div className="v2-words-pick" role="group" aria-label="Which words">
        {LAYERS.map((layer) => (
          <button key={layer} type="button" aria-pressed={shown === layer} onClick={() => setShown(layer)} data-words-pick={layer}>{WORDS[layer].name}</button>
        ))}
      </div>
      <div className="v2-words-layers">
        {LAYERS.map((layer) => (
          <section key={layer} className="v2-words-layer" data-words-layer={layer} data-shown={shown === layer ? '' : undefined} aria-label={WORDS[layer].name}>
            <h2 className="v2-words-name">{WORDS[layer].name}</h2>
            <p className="v2-words-line">{WORDS[layer].line}</p>
            {ready[layer].posts.length === 0 && <p className="v2-words-empty">{WORDS[layer].empty}</p>}
            <ol tabIndex={ready[layer].posts.length > 2 ? 0 : undefined} aria-label={`Words left: ${WORDS[layer].name}`}>
              {ready[layer].posts.map((post) => (
                <li key={post.id} data-words-post={post.id} data-answering={to?.id === post.id ? '' : undefined}>
                  <Said post={post} layer={layer} />
                  {!post.from && !post.mine && <button type="button" className="v2-link v2-words-answer" onClick={() => pick(post)} aria-label={WORDS.answerTo(post.writer.name)}>{WORDS.answer}</button>}
                  {post.answers.length > 0 && (
                    <ol className="v2-words-answers">
                      {post.answers.map((a) => <li key={a.id}><Said post={a} layer={layer} /></li>)}
                    </ol>
                  )}
                </li>
              ))}
              {ready[layer].next && <li><button type="button" className="v2-link" onClick={() => void more(layer)}>{WORDS.more}</button></li>}
            </ol>
          </section>
        ))}
      </div>
      <form className="v2-words-form" onSubmit={send} data-words-form={to ? 'answer' : 'own'}>
        <label className="v2-words-ask" htmlFor={`${id}-words`}>{waiting ? WORDS.first : to ? WORDS.answerTo(to.writer.name) : WORDS.own}</label>
        {to && <p className="v2-words-to" data-words-to>{waiting && `${WORDS.answerTo(to.writer.name)}: `}{to.body}</p>}
        <div className="v2-words-row">
          <textarea ref={field} id={`${id}-words`} rows={1} value={body} onChange={(e) => setBody(e.target.value)} maxLength={2000} placeholder={WORDS.field} data-words-field />
          <button type="submit" disabled={!body.trim() || busy}>{to ? WORDS.send : WORDS.leave}</button>
        </div>
        {body.trim() && !account.isSignedIn && (
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder={WORDS.name} aria-label={WORDS.name} autoComplete="given-name" data-words-name />
        )}
        {body.trim() && LASTING_LINE && <p className="v2-words-line" data-lasting-line>{LASTING_LINE}</p>}
        {!waiting && answering && <button type="button" className="v2-link v2-words-answer" onClick={() => setAnswering(null)}>{WORDS.back}</button>}
        {said && <p className="v2-words-line" role="status">{said}</p>}
      </form>
    </div>
  );
};

export default WordsSide;
