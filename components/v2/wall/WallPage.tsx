import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { useAccount } from '../../../lib/account/useAccount';
import { piecePath } from '../../../utils/pieceSlug';
import { linkLabel } from '../../../utils/sharedLinks';
import {
  ABUSE_KINDS,
  WALL_ERRORS,
  isPieceFireKey,
  readPieceWall,
  sampleFire,
  sampleWall,
  toAnswer,
  type PieceWall,
  type WallPost,
  type WallThread,
} from '../../../utils/pieceWall';
import ArtImage from '../../ArtImage';
import SignInModal from '../../account/SignInModal';
import { isPreview } from '../foundation/isPreview';
import { altFor } from '../workDisplay';
import { publicVenueFor } from '../../../data/v2/globe/venues';
import { fireCardSvg } from '../../../utils/fireCard';
import { LASTING_LINE } from '../../../data/v2/lastingLine';
import FireFound, { type GuestMark } from './FireFound';
import { guestToken } from '../../../utils/fireGuest';
import { addWords, type AddedWords } from '../../../utils/yourWords';
import { AddedList, WriteOn } from '../words/Added';
import { BOOK, GlassCard, GuestReader, PieceRoom, Signature, type Reading, type SendLetter } from './GuestBook';

/*
 * A piece's own wall (Adrian, 16 December 2026, after his friend's idea): a QR
 * beside a piece in a public place opens this page. The piece stands large;
 * below it, what people standing in front of it have left, and their answers
 * to each other, each under the name and tag they chose, with their links
 * where they chose to share them. Nobody needs an account (G89). Opened from
 * anywhere else, a work's address leads to the words side of its own page.
 *
 * The same page is a physical piece's fire (Adrian, 20 December 2026: "every
 * art piece that someone has in their house, if they decide to display the QR
 * by it, their friends and family can really share their impact and feed the
 * energy of it"). Its address is the piece's public code, /wall/AR-XXXXXXXX;
 * whoever holds the piece opens it to guests and looks after what is left,
 * here on the same page (functions/api/_lib/pieceWall.js, migration 064).
 *
 * The words of this page are stand-ins until Adrian writes his.
 */

const archiveById = new Map(FULL_ARCHIVE.map((art) => [art.id, art]));

type Load =
  | { state: 'loading' }
  | { state: 'ready'; wall: PieceWall; sample: boolean }
  | { state: 'closed'; artworkId?: string };

/** Drafted 20 December 2026 for a piece's fire, not Adrian's words yet. */
const FIRE = {
  keeperIntro: 'Your piece’s fire. What your guests leave here stays with it, through every home it ever has.',
  heading: 'Its fire',
  feed: 'Feed its fire',
  placeholder: 'What would you like to leave in it?',
  empty: 'Nobody has fed it yet. Be the first.',
  closed: 'This piece’s fire is resting. Whoever holds it has not opened it to new words.',
  showHolder: 'Show whoever holds it',
  keeperTitle: 'You look after this fire',
  keeperLine: 'Guests reach it through the gateway beside the piece. Everything left here stays with the piece and becomes part of its record. You can take down abuse left while it is in your care, or only a link and leave the words, nothing else.',
  open: 'Open to guests',
  closedNow: 'Closed to new words',
  card: 'The card to stand beside it',
  cardLine: 'Print its gateway and set it by the piece. Anyone who opens it can feed its fire.',
  cardGet: 'Download the card',
  takeDown: 'Take down as abuse',
  which: 'Which kind?',
  what: 'What should come down?',
  allOfIt: 'All of it',
  // the page their own inbox opens (functions/api/_lib/guestWays.js)
  letters: 'May people write to you?',
  lettersLine: 'People who read what you left with this piece can send you a letter. Your address is never shown. You can change your mind from any letter.',
  lettersYes: 'Yes, they may',
  lettersNo: 'No, forget my email',
  lettersOn: 'People can write to you now.',
  lettersOff: 'Your email is forgotten. Nobody can write to you.',
  marked: (n: number) => (n === 1 ? 'Marked by one guest' : `Marked by ${n} guests`),
};

/** The ways someone left to be reached, each as its holder can take it down (G68). */
function waysOf(post: WallPost): { key: string; label: string }[] {
  const seen = new Set<string>();
  return [
    ...post.writer.links.filter((link) => !seen.has(link.kind) && Boolean(seen.add(link.kind))).map((link) => ({ key: link.kind as string, label: linkLabel(link) })),
    ...(post.writer.letters ? [{ key: 'email', label: BOOK.writeTo(post.writer.name) }] : []),
  ];
}

const Compose: React.FC<{
  label: string;
  placeholder: string;
  onSend: (body: string) => Promise<string | null>;
  onCancel?: () => void;
  autoFocus?: boolean;
}> = ({ label, placeholder, onSend, onCancel, autoFocus }) => {
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim() || busy) return;
    setBusy(true);
    const failed = await onSend(body);
    setBusy(false);
    if (failed) setError(failed);
    else { setBody(''); setError(null); }
  };
  return (
    <form onSubmit={send} className="flex flex-col gap-3" data-wall-compose>
      {LASTING_LINE && <p className="font-body text-sm text-v2-ink" data-lasting-line>{LASTING_LINE}</p>}
      <label className="sr-only" htmlFor={`${label}-words`}>{label}</label>
      <textarea
        id={`${label}-words`}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder={placeholder}
        maxLength={2000}
        rows={4}
        autoFocus={autoFocus}
        className="v2-reading w-full max-w-none bg-v2-raised text-v2-ink p-4 border border-v2-line focus:border-v2-ink-muted outline-none"
      />
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <button type="submit" disabled={!body.trim() || busy} className="v2-caps text-sm text-v2-title border border-v2-ink-muted hover:border-v2-title disabled:opacity-50 px-5 py-3">
          {label}
        </button>
        {onCancel && <button type="button" className="v2-word text-xs" onClick={onCancel}>cancel</button>}
        {error && <p className="font-body text-sm text-v2-ink" role="alert">{error}</p>}
      </div>
    </form>
  );
};


const WallPage: React.FC = () => {
  const { id = '' } = useParams();
  const [params] = useSearchParams();
  const fireKey = isPieceFireKey(id);
  const preview = isPreview();
  // Preview only: /wall/<work id>?as=guest or ?as=keeper shows a piece's fire
  // in someone's home, as a guest or its caretaker sees it, with sample words.
  const sampleAs = preview && !fireKey ? params.get('as') : null;
  const fireSample = sampleAs === 'guest' || sampleAs === 'keeper' ? sampleAs : null;
  const account = useAccount();
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [answering, setAnswering] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [takingDown, setTakingDown] = useState<{ id: string; what: string | null } | null>(null);
  const [reading, setReading] = useState<Reading>(null);
  const asked = useRef(false);
  // From their own inbox: may people write to them? The key is dropped from the address bar at once.
  const [letters, setLetters] = useState<{ postId: string; token: string } | null>(() => {
    const [postId, token] = (params.get('letters') ?? '').split('.');
    return postId && token ? { postId, token } : null;
  });
  const [lettersSaid, setLettersSaid] = useState<string | null>(null);
  const [again, setAgain] = useState(0);
  // Standing with the piece (G63): the card's QR opens /wall/<code>?here. Kept for this visit, and
  // dropped from the address bar at once so a shared address never carries it.
  const [here] = useState(() => {
    if (fireSample) return true;
    const mark = `fire-here:${id}`;
    try {
      if (params.has('here')) { sessionStorage.setItem(mark, '1'); return true; }
      return sessionStorage.getItem(mark) === '1';
    } catch { return params.has('here'); }
  });
  useEffect(() => {
    if ((!params.has('here') && !params.has('letters')) || typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.delete('here');
    url.searchParams.delete('letters');
    // A round mandala code pads the address with "#" and digits (PR 395); those go with ?here.
    const hash = /^#\d+$/.test(url.hash) ? '' : url.hash;
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${hash}`);
  }, [params]);
  const loadedWork = load.state === 'ready' ? load.wall.artworkId : load.state === 'closed' ? load.artworkId : undefined;
  const art = archiveById.get(fireKey ? loadedWork ?? '' : id);
  const key = fireKey ? id : art?.id ?? id;

  const isFire = fireKey || fireSample !== null;

  const refresh = useCallback(async () => {
    if (!fireKey && !archiveById.has(id)) return;
    if (fireSample) {
      setLoad({ state: 'ready', wall: sampleFire(id, { keeper: fireSample === 'keeper' }), sample: true });
      return;
    }
    const sample = () => (!fireKey && preview ? { state: 'ready' as const, wall: sampleWall(id), sample: true } : { state: 'closed' as const });
    try {
      const guest = guestToken();
      const response = await account.fetchAuthed(`/api/wall/${encodeURIComponent(id)}`, { headers: { Accept: 'application/json', ...(guest ? { 'X-Fire-Guest': guest } : {}) } });
      if (!response.ok) {
        const failed = await response.json().catch(() => ({})) as { error?: string; artworkId?: string };
        if (failed.error === 'fire_closed' && typeof failed.artworkId === 'string') {
          setLoad({ state: 'closed', artworkId: failed.artworkId });
          return;
        }
        setLoad(sample());
        return;
      }
      const wall = readPieceWall(await response.json());
      if (wall && (wall.posts.length || !preview || fireKey)) setLoad({ state: 'ready', wall, sample: false });
      else setLoad(sample());
    } catch {
      setLoad(sample());
    }
  }, [id, fireKey, fireSample, preview, account]);

  useEffect(() => { void refresh(); }, [refresh]);

  const act = useCallback(async (payload: Record<string, unknown>): Promise<string | null> => {
    if (!art) return 'wall_not_found';
    if (load.state === 'ready' && load.sample) {
      // On the preview a guest's words join the sample fire on this screen only, so the moment can be tried.
      if (payload.action === 'guest-post' && typeof payload.body === 'string' && !payload.parentId) {
        const mark: WallThread = {
          id: `sample-mine-${Date.now()}`, body: payload.body, createdAt: new Date().toISOString(), mine: true,
          writer: { name: typeof payload.name === 'string' && payload.name ? payload.name : 'Someone', tag: typeof payload.instagram === 'string' ? payload.instagram : null, links: [
            ...(typeof payload.instagram === 'string' ? [{ kind: 'instagram' as const, url: `https://www.instagram.com/${payload.instagram}/` }] : []),
            ...(typeof payload.website === 'string' ? [{ kind: 'website' as const, url: payload.website }] : []),
          ], guest: true },
          answers: [],
        };
        setLoad({ ...load, wall: { ...load.wall, posts: [mark, ...load.wall.posts] } });
        return null;
      }
      if (payload.action === 'guest-post' && typeof payload.body === 'string' && typeof payload.parentId === 'string') {
        const said: WallPost = { id: `sample-answer-${Date.now()}`, body: payload.body, createdAt: new Date().toISOString(), mine: true,
          writer: { name: typeof payload.name === 'string' && payload.name ? payload.name : 'Someone', tag: null, links: [], guest: true } };
        setLoad({ ...load, wall: { ...load.wall, posts: load.wall.posts.map((p) => (p.id === payload.parentId ? { ...p, answers: [...p.answers, said] } : p)) } });
        return null;
      }
      return 'These are sample words on the preview, so nothing is sent yet.';
    }
    const guest = guestToken();
    const response = await account.fetchAuthed(`/api/wall/${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...(guest ? { 'X-Fire-Guest': guest } : {}) },
      body: JSON.stringify(payload),
    }).catch(() => null);
    if (!response) return 'The wall could not be reached. Try again in a moment.';
    if (!response.ok) {
      const code = await response.json().then((b: { error?: string }) => b.error ?? '').catch(() => '');
      return WALL_ERRORS[code] ?? 'Something went wrong. Try again in a moment.';
    }
    const result = await response.json().catch(() => null) as { asked?: boolean } | null;
    asked.current = result?.asked === true;
    await refresh();
    return null;
  }, [art, key, account, load, refresh]);

  useMetaTags({
    title: art ? `${art.title}: ${isFire ? 'its fire' : 'its wall'}` : 'A piece’s wall',
    description: art ? `What people standing in front of ${art.title} have left, and their answers to each other.` : 'A piece’s wall.',
  });

  if (!art && load.state === 'loading' && fireKey) {
    return <div className="max-w-3xl mx-auto px-5 md:px-8 py-24" data-v2="wall" aria-busy="true" />;
  }
  if (!art) {
    return (
      <div className="max-w-3xl mx-auto px-5 md:px-8 py-24 flex flex-col gap-4" data-v2="wall">
        <h1 className="v2-heading">No wall here</h1>
        <p className="font-body text-v2-ink-muted">This address does not name a piece. <Link className="v2-link" to="/creations?view=wander">See every work</Link>.</p>
      </div>
    );
  }

  // From anywhere, a work's words are read and left on its own page (G89); this one is for standing in front of it.
  if (!fireKey && !fireSample && !here && !letters && !lettersSaid) return <Navigate to={`${piecePath(art)}?side=words`} replace />;

  const venue = isFire ? null : publicVenueFor(art.id);
  const wall = load.state === 'ready' ? load.wall : null;
  const posts = wall?.posts ?? [];
  const keeper = wall?.keeper === true;
  const fire = wall?.fire;
  const canWrite = account.isSignedIn || (load.state === 'ready' && load.sample && fireSample === 'keeper');
  // Nobody needs an account to leave words (G62, G89): they go back to their own turn, the hold and their words.
  const signIn = !here ? (
    <p className="font-body text-v2-ink-muted" data-wall-sign-in>Its fire is fed by those who stand with it. Find it, and open the gateway beside it.</p>
  ) : (
    <button type="button" onClick={() => { setAgain((n) => n + 1); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
      className="self-start v2-caps text-sm text-v2-title border border-v2-ink-muted hover:border-v2-title px-5 py-3" data-wall-sign-in>
      {isFire ? FIRE.feed : 'Leave your words'}
    </button>
  );
  /** Leaves words here, or answers someone, with or without an account. */
  const say = (body: string, more: Record<string, unknown> = {}) => {
    const { parentId, ...mark } = more;
    return act({ action: account.isSignedIn ? 'post' : 'guest-post', body, here, ...(parentId ? { parentId } : {}), ...(account.isSignedIn ? {} : mark) });
  };
  const flagLabel = isFire && fire?.holder !== 'studio' ? FIRE.showHolder : 'Show the studio';
  const setFire = async (next: { open: boolean }) => setNotice(await act({ action: 'keep-fire', ...next }));

  const onLetter: SendLetter = (postId, letter) => act({
    action: 'write', postId, from: letter.from, words: letter.words, ...(letter.name ? { name: letter.name } : {}), ...(letter.fax ? { fax: letter.fax } : {}),
  });
  const answerLetters = async (allow: boolean) => {
    if (!letters) return;
    const failed = await act({ action: 'letters', postId: letters.postId, token: letters.token, allow });
    setLettersSaid(failed ?? (allow ? FIRE.lettersOn : FIRE.lettersOff));
    if (!failed) setLetters(null);
  };

  const actions = (p: WallPost, top: boolean) => (
    <div className="flex flex-wrap gap-x-5 gap-y-1 font-body text-sm">
      {top && (canWrite
        ? <button type="button" className="v2-link" onClick={() => setAnswering(answering === p.id ? null : p.id)}>Answer</button>
        : here && (!isFire || fire?.open) && <button type="button" className="v2-link" onClick={() => setAnswering(answering === p.id ? null : p.id)}>Answer</button>)}
      {/* No way back for the writer: they can add to their words, never remove them (G77). The server's own
          'remove' action is left in place, unused, until the lawyer has answered. */}
      {!p.mine && canWrite && !keeper && (
        <button type="button" className="text-v2-ink-muted hover:text-v2-ink underline underline-offset-4" data-wall-flag
          onClick={async () => setNotice((await act({ action: 'flag', postId: p.id })) ?? `Thank you. ${isFire && fire?.holder !== 'studio' ? 'Whoever holds it' : 'The studio'} will look at it.`)}>
          {flagLabel}
        </button>
      )}
      {abuse(p, waysOf(p))}
    </div>
  );

  // Whoever holds the piece looks after its fire (Adrian, 20 December 2026): only abuse, and only
  // from their own era, because it holds the record (Adrian, 00:31 20 December). One addition can
  // come down on its own, leaving the words before it (G78).
  const abuse = (p: { id: string; canTakeDown?: boolean }, ways: { key: string; label: string }[] = []) => (
      keeper && p.canTakeDown && (takingDown?.id === p.id ? (
        <span className="flex flex-wrap items-baseline gap-x-4 gap-y-1" role="group" aria-label={takingDown.what ? FIRE.which : FIRE.what} data-wall-keep-abuse>
          <span className="text-v2-ink-muted">{takingDown.what ? FIRE.which : FIRE.what}</span>
          {/* All of it, or only one way to reach them, leaving the words (G68). */}
          {!takingDown.what && [{ key: 'words', label: FIRE.allOfIt }, ...ways].map((part) => (
            <button key={part.key} type="button" className="v2-link" data-wall-keep-what={part.key} onClick={() => setTakingDown({ id: p.id, what: part.key })}>{part.label}</button>
          ))}
          {takingDown.what && ABUSE_KINDS.map((kind) => (
            <button key={kind.key} type="button" className="v2-link" data-wall-keep-abuse-kind={kind.key}
              onClick={async () => {
                const what = takingDown.what;
                setTakingDown(null);
                setNotice(await act(what === 'words'
                  ? { action: 'keep-remove', postId: p.id, abuse: kind.key }
                  : { action: 'keep-remove-link', postId: p.id, link: what, abuse: kind.key }));
              }}>
              {kind.label}
            </button>
          ))}
          <button type="button" className="v2-word text-xs" onClick={() => setTakingDown(null)}>cancel</button>
        </span>
      ) : (
        <button type="button" className="text-v2-ink-muted hover:text-v2-ink underline underline-offset-4" data-wall-keep-remove
          onClick={() => setTakingDown({ id: p.id, what: ways.length ? null : 'words' })}>
          {FIRE.takeDown}
        </button>
      ))
  );

  // Their own words stay as they left them; they can write on under them (G78).
  const writeOn = (p: WallPost) => (p.mine ? (
    <WriteOn all onAdd={async (body, attempt) => {
      if (load.state === 'ready' && load.sample) {
        const onto = <T extends WallPost>(post: T): T => (post.id !== p.id ? post
          : { ...post, added: [...(post.added ?? []), { id: attempt, body, createdAt: new Date().toISOString() }] });
        setLoad({ ...load, wall: { ...load.wall, posts: load.wall.posts.map((t) => ({ ...onto(t), answers: t.answers.map(onto) })) } });
        return null;
      }
      const failed = await addWords(account.fetchAuthed, p.id, body, attempt, guestToken());
      if (!failed) await refresh();
      return failed;
    }} />
  ) : null);
  const addedFoot = keeper ? (more: AddedWords) => abuse(more) || null : undefined;

  const keeperMarks = (p: WallPost) => (keeper && p.flags ? (
    <p className="v2-data text-v2-ink-muted" data-wall-keeper-marks>{FIRE.marked(p.flags)}</p>
  ) : null);

  // Whoever scanned it finds a light first (FireFound); its holder comes straight to the fire.
  const found = !keeper && load.state !== 'loading' && !letters && !lettersSaid;
  return (
    <div data-v2="wall">
    {(letters || lettersSaid) && (
      <section className="max-w-2xl mx-auto px-5 md:px-8 py-16 flex flex-col items-start gap-5" aria-labelledby="letters-heading" data-wall-letters>
        <h1 id="letters-heading" className="v2-heading">{FIRE.letters}</h1>
        {letters && <p className="v2-reading text-v2-ink">{FIRE.lettersLine}</p>}
        {lettersSaid && <p className="v2-reading text-v2-ink" role="status">{lettersSaid}</p>}
        {letters && (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <button type="button" className="v2-found-place" onClick={() => answerLetters(true)} data-letters-yes>{FIRE.lettersYes}</button>
            <button type="button" className="v2-found-quiet" onClick={() => answerLetters(false)} data-letters-no>{FIRE.lettersNo}</button>
          </div>
        )}
      </section>
    )}
    {/* One piece, held still behind the whole fire while everything scrolls in front of it
        (Adrian, 01:50 UTC 24 December 2026: "static, not scrolling"). */}
    <div className="v2-fire" data-wall-fire>
    <PieceRoom art={art} />
    {/* Its holder reads the name below; a guest sees the piece itself, so the name is for anyone listening. */}
    {!keeper && <h1 className="sr-only">{art.title}</h1>}
    {found && (
      <FireFound
        key={again}
        startAt={again ? (toAnswer(posts) ? 1 : 2) : 0}
        here={here}
        art={art}
        posts={posts}
        open={isFire ? fire?.open === true : true}
        signedIn
        ways={!account.isSignedIn}
        onLetter={onLetter}
        onAnswer={(post, body, name) => say(body, { parentId: post.id, ...(name.trim() ? { name: name.trim() } : {}) })}
        onPlace={async (body: string, mark: GuestMark) => {
          asked.current = false;
          const chosen = Object.fromEntries(Object.entries(mark).filter(([, value]) => value));
          const failed = await say(body, chosen);
          return { failed, asked: asked.current };
        }}
        onSignIn={() => setSigningIn(true)}
        draftKey={`fire-draft:${key}`}
        where={venue ? `${venue.venue}, ${venue.city}` : null}
      />
    )}
    {keeper && <div className="relative bg-v2-ground"><div className="max-w-6xl mx-auto px-5 md:px-8 pt-8 pb-16 grid gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16">
      {/* For its holder the piece stands large; on a wide screen it stays in view while they read. */}
      <figure className="lg:sticky lg:top-24 self-start flex flex-col gap-4">
        <div className="bg-v2-raised [&>div]:h-full">
          {art.coverImage && <ArtImage publicId={art.coverImage} alt={altFor(art)} variant="product" className="w-full h-auto object-contain" />}
        </div>
        <figcaption className="flex flex-wrap items-baseline justify-between gap-3">
          <span className="font-body text-sm text-v2-ink-muted">{[art.year, art.material].filter(Boolean).join(' · ')}</span>
          <Link to={piecePath(art)} className="v2-link font-body text-sm">The piece</Link>
        </figcaption>
      </figure>

      <section aria-labelledby="wall-heading" className="flex flex-col gap-10 min-w-0">
        <header className="flex flex-col gap-4" data-wall-arrival>
          {venue && <p className="v2-data text-v2-ink-muted" data-wall-venue>You are standing in front of it · {venue.venue}, {venue.city}</p>}
          <h1 id="wall-heading" className="v2-heading">{art.title}</h1>

          <p className="v2-reading text-v2-ink-muted" data-wall-intro>
            {FIRE.keeperIntro}
          </p>
        </header>

        {fire && (
          <section aria-labelledby="keeper-heading" className="flex flex-col gap-4 border border-v2-line p-5 md:p-6" data-wall-keeper>
            <h2 id="keeper-heading" className="v2-data text-v2-ink">{FIRE.keeperTitle}</h2>
            <p className="font-body text-sm text-v2-ink-muted">{FIRE.keeperLine}</p>
            <div className="flex flex-wrap gap-3" role="group" aria-label={FIRE.open}>
              <button type="button" aria-pressed={fire.open} data-wall-keep-open={fire.open ? 'open' : 'closed'}
                className={`v2-caps text-xs px-4 py-2 border ${fire.open ? 'border-v2-title text-v2-title' : 'border-v2-line text-v2-ink-muted'}`}
                onClick={() => setFire({ open: !fire.open })}>
                {fire.open ? FIRE.open : FIRE.closedNow}
              </button>
            </div>
            {wall?.publicCode && (() => {
              const card = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(fireCardSvg(wall.publicCode, art.title))}`;
              return (
                <div className="flex gap-5 items-start pt-2" data-wall-keep-card>
                  <img src={card} alt={`${FIRE.card}: ${art.title}`} className="w-24 flex-none border border-v2-line" />
                  <div className="flex flex-col gap-2">
                    <p className="font-body text-sm text-v2-ink">{FIRE.card}</p>
                    <p className="font-body text-sm text-v2-ink-muted">{FIRE.cardLine}</p>
                    <a href={card} download={`${art.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-fire-card.svg`} className="v2-link font-body text-sm self-start">{FIRE.cardGet}</a>
                  </div>
                </div>
              );
            })()}
          </section>
        )}

      </section>
    </div></div>}

    {/* The guest book itself: the piece fills the room, every card of dark glass in front of it (G67). */}
    <section id="leave" className="v2-book scroll-mt-14" aria-labelledby="book-heading" data-wall-book>
      <div className="v2-book-inner">
        <div className="flex flex-col gap-4 max-w-2xl">
          <h2 id="book-heading" className="v2-heading">{isFire ? FIRE.heading : 'Its wall'}</h2>
          {canWrite
            ? <Compose label={isFire ? FIRE.feed : 'Leave your words'} placeholder={isFire ? FIRE.placeholder : 'What do you feel here?'} onSend={(body) => say(body)} />
            : signIn}
        </div>
        {notice && <p className="v2-glass-words" role="status">{notice}</p>}
        {load.state === 'ready' && load.sample && <span className="v2-sample-stamp self-start" data-sample-stamp>Sample</span>}
        {load.state === 'closed' && <p className="v2-glass-words" data-wall-closed>{isFire ? FIRE.closed : 'This wall is not open yet.'}</p>}

        {load.state === 'ready' && (posts.length ? (
          <ol className="v2-glass-cards" data-wall-posts>
            {posts.map((p) => (
              <li key={p.id} data-wall-post={p.id}>
                <GlassCard words={p.body} writer={p.writer} createdAt={p.createdAt} first={isFire && p.first} from={p.from} added={p.added} addedFoot={addedFoot}
                  onRead={() => setReading({ post: p })} onWrite={() => setReading({ post: p, writing: true })}>
                  {keeperMarks(p)}
                  {/* words left on Mandala Codes are answered and looked after there */}
                  {!p.from && writeOn(p)}
                  {!p.from && actions(p, true)}
                  {(p.answers.length > 0 || answering === p.id) && (
                    <ol className="v2-glass-answers" data-wall-answers>
                      {p.answers.map((a) => (
                        <li key={a.id} data-wall-answer={a.id}>
                          {keeperMarks(a)}
                          <p className="v2-glass-words">{a.body}</p>
                          <Signature writer={a.writer} createdAt={a.createdAt} onWrite={() => setReading({ post: a, writing: true })} />
                          <AddedList added={a.added} foot={addedFoot} />
                          {writeOn(a)}
                          {actions(a, false)}
                        </li>
                      ))}
                      {answering === p.id && (
                        <li>
                          <Compose
                            label="Answer"
                            placeholder={`Answer ${p.writer.name}`}
                            autoFocus
                            onCancel={() => setAnswering(null)}
                            onSend={async (body) => {
                              const failed = await say(body, { parentId: p.id });
                              if (!failed) setAnswering(null);
                              return failed;
                            }}
                          />
                        </li>
                      )}
                    </ol>
                  )}
                </GlassCard>
              </li>
            ))}
          </ol>
        ) : <p className="v2-glass-words" data-wall-empty>{isFire ? FIRE.empty : 'Nobody has left words here yet. Be the first.'}</p>)}
      </div>
    </section>
    </div>
    <GuestReader reading={reading} onClose={() => setReading(null)} onSend={onLetter} />
    {signingIn && <SignInModal onClose={() => setSigningIn(false)} onSignedIn={() => { setSigningIn(false); void refresh(); }} />}
    </div>
  );
};

export default WallPage;
