import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { useAccount } from '../../../lib/account/useAccount';
import { guestToken } from '../../../utils/fireGuest';
import { piecePath } from '../../../utils/pieceSlug';
import { addWords, claimWords, dayOf, readYourWords, type WordsHome, type YourWords, type YourWordsEntry } from '../../../utils/yourWords';
import ArtImage from '../../ArtImage';
import SignInModal from '../../account/SignInModal';
import { isPreview } from '../foundation/isPreview';
import { displayTitle } from '../workDisplay';
import { ADDED, AddedList, WriteOn } from './Added';

/*
 * Everything one person wrote, newest first, and writing on it (Adrian,
 * 24 December 2026: "if they are logged in and they have access to what it is,
 * which would be ideal, they can follow up on anything they wrote and continue
 * to write on it"; canon/rulings.md G78). Signed in, that is every dream,
 * garden answer and word left at a fire. Without an account it is what this
 * device left, and signing in lets them say which of it is theirs.
 *
 * Plain labels only: the words on this page are the visitor's own.
 */
const PAGE = {
  title: ADDED.yours,
  none: 'Nothing here yet.',
  device: 'These are the words left from this device. Sign in to reach them from anywhere.',
  signIn: 'Sign in',
  signInLine: 'Sign in to see everything you wrote.',
  waiting: 'Left before you signed in',
  waitingLine: 'From this device, or with your email.',
  mine: 'This is mine',
  failed: 'Your words could not be opened right now.',
  notYet: 'Adding is not open yet.',
  sample: 'Sample. Nothing here is sent.',
};

const HOME: Record<WordsHome, string> = { shine: 'Everyone can read it', keep: 'Private, kept with the piece', seal: 'Sealed' };
const KIND: Record<YourWordsEntry['kind'], string> = { post: 'Fire', dream: 'Dream', answer: 'Garden' };

const archiveById = new Map(FULL_ARCHIVE.map((art) => [art.id, art]));

/** Sample words, on the preview at /words?as=sample only. Nobody wrote them. */
function sampleWords(): YourWords {
  const ids = ['UL-102', 'SIG-107', 'MAN-004'].filter((id) => archiveById.has(id));
  const at = (day: number, month = 11) => new Date(Date.UTC(2026, month, day, 9)).toISOString();
  const words: YourWordsEntry[] = [
    { id: 'sample-w1', kind: 'post', body: 'We sat under it all night talking about Dad. I want some of that evening to stay in here with it.', question: null, writtenAt: at(20), artworkId: ids[0], publicCode: null, home: 'shine',
      added: [{ id: 'sample-a1', body: 'His birthday today. We lit a candle in front of it.', createdAt: at(23) }] },
    { id: 'sample-w2', kind: 'dream', body: 'A slower year, and enough quiet to hear what comes next.', question: null, writtenAt: at(2), artworkId: ids[1], publicCode: null, home: 'shine' },
    { id: 'sample-w3', kind: 'answer', body: 'The year the house was full of boxes and nobody knew where to sit.', question: 'What you were living through', writtenAt: at(14, 10), artworkId: ids[2], publicCode: null, home: 'keep' },
  ];
  return { ready: true, words: words.filter((w) => w.artworkId), waiting: [] };
}

type Load = { state: 'loading' | 'failed' } | { state: 'ready'; mine: YourWords; sample: boolean };

const Entry: React.FC<{ entry: YourWordsEntry; children: React.ReactNode }> = ({ entry, children }) => {
  const art = archiveById.get(entry.artworkId);
  const title = art ? displayTitle(art) : entry.artworkId;
  return (
    <article className="v2-your-words" data-your-words={entry.id} aria-label={`${title}, ${dayOf(entry.writtenAt)}`}>
      {art?.coverImage && (
        <Link to={piecePath(art)} className="v2-your-words-art" aria-hidden="true" tabIndex={-1}>
          <ArtImage publicId={art.coverImage} alt="" variant="tile" />
        </Link>
      )}
      <div className="v2-glass">
        <header className="flex flex-col gap-1 w-full">
          <h2 className="v2-glass-name">{art ? <Link to={piecePath(art)}>{title}</Link> : title}</h2>
          <p className="v2-glass-when">{KIND[entry.kind]} · <time dateTime={entry.writtenAt}>{dayOf(entry.writtenAt)}</time> · <span data-home={entry.home}>{HOME[entry.home]}</span></p>
          {entry.question && <p className="v2-glass-when">{entry.question}</p>}
        </header>
        {/* whole, never cut: this is the place to read them again */}
        <div><p className="v2-glass-words">{entry.body}</p></div>
        <AddedList added={entry.added} />
        {children}
      </div>
    </article>
  );
};

const YourWordsPage: React.FC = () => {
  const account = useAccount();
  const [params] = useSearchParams();
  const { isSignedIn, isLoaded } = account;
  const fetchAuthed = useRef(account.fetchAuthed);
  fetchAuthed.current = account.fetchAuthed;
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [signingIn, setSigningIn] = useState(false);
  const [said, setSaid] = useState<string | null>(null);
  const [claiming, setClaiming] = useState<string | null>(null);

  const sample = isPreview() && params.get('as') === 'sample';
  const refresh = useCallback(async () => {
    if (sample) { setLoad({ state: 'ready', mine: sampleWords(), sample: true }); return; }
    const guest = guestToken();
    const response = await fetchAuthed.current('/api/words', { headers: { Accept: 'application/json', ...(guest ? { 'X-Fire-Guest': guest } : {}) } }).catch(() => null);
    const mine = response?.ok ? readYourWords(await response.json().catch(() => null)) : null;
    setLoad(mine ? { state: 'ready', mine, sample: false } : { state: 'failed' });
    // who is signed in decides whose words these are
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSignedIn, sample]);
  useEffect(() => { if (isLoaded) void refresh(); }, [isLoaded, refresh]);

  useMetaTags({ title: PAGE.title, description: PAGE.title });
  // One person's page: search engines have no business here.
  useEffect(() => {
    const tag = document.createElement('meta');
    tag.name = 'robots';
    tag.content = 'noindex';
    document.head.appendChild(tag);
    return () => tag.remove();
  }, []);

  const ready = load.state === 'ready' ? load : null;
  const add = (entry: YourWordsEntry) => async (body: string, key: string) => {
    if (ready?.sample) {
      const words = ready.mine.words.map((w) => (w.id === entry.id
        ? { ...w, added: [...(w.added ?? []), { id: key, body, createdAt: new Date().toISOString() }] } : w));
      setLoad({ ...ready, mine: { ...ready.mine, words } });
      return null;
    }
    const failed = await addWords(fetchAuthed.current, entry.id, body, key, guestToken());
    if (!failed) await refresh();
    return failed;
  };
  const claim = async (entry: YourWordsEntry) => {
    setClaiming(entry.id);
    const failed = await claimWords(fetchAuthed.current, entry.id, guestToken());
    setSaid(failed);
    if (!failed) await refresh();
    setClaiming(null);
  };

  return (
    <div className="v2-your-words-page" data-v2="words" aria-busy={load.state === 'loading'}>
      <header className="flex flex-col items-start gap-4">
        <h1 className="v2-heading">{PAGE.title}</h1>
        {ready?.sample && <p className="v2-reading text-v2-ink-muted" data-words-sample>{PAGE.sample}</p>}
        {!sample && isLoaded && !isSignedIn && (
          <>
            <p className="v2-reading text-v2-ink-muted">{ready?.mine.words.length ? PAGE.device : PAGE.signInLine}</p>
            <button type="button" className="v2-found-place" onClick={() => setSigningIn(true)} data-words-sign-in>{PAGE.signIn}</button>
          </>
        )}
        {load.state === 'failed' && <p className="v2-reading text-v2-ink" role="status">{PAGE.failed}</p>}
        {ready && !ready.mine.ready && <p className="v2-reading text-v2-ink" role="status">{PAGE.notYet}</p>}
        {said && <p className="v2-reading text-v2-ink" role="alert">{said}</p>}
      </header>

      {ready && ready.mine.waiting.length > 0 && (
        <section className="flex flex-col gap-6" aria-labelledby="words-waiting" data-words-waiting>
          <header className="flex flex-col gap-1">
            <h2 id="words-waiting" className="v2-heading">{PAGE.waiting}</h2>
            <p className="v2-reading text-v2-ink-muted">{PAGE.waitingLine}</p>
          </header>
          {ready.mine.waiting.map((entry) => (
            <Entry key={entry.id} entry={entry}>
              <button type="button" className="v2-found-place" disabled={claiming !== null} onClick={() => claim(entry)} data-words-claim>{PAGE.mine}</button>
            </Entry>
          ))}
        </section>
      )}

      {ready && ready.mine.words.length > 0 && (
        <section className="flex flex-col gap-6" aria-label={PAGE.title} data-words-list>
          {ready.mine.words.map((entry) => (
            <Entry key={entry.id} entry={entry}><WriteOn onAdd={add(entry)} max={entry.kind === 'post' ? 2000 : 4000} privately={entry.home !== 'shine'} /></Entry>
          ))}
        </section>
      )}
      {ready?.mine.ready && isSignedIn && !ready.mine.words.length && !ready.mine.waiting.length && <p className="v2-reading text-v2-ink-muted" data-words-none>{PAGE.none}</p>}

      {signingIn && <SignInModal onClose={() => setSigningIn(false)} onSignedIn={() => setSigningIn(false)} />}
    </div>
  );
};

export default YourWordsPage;
