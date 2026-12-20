import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { useAccount } from '../../../lib/account/useAccount';
import { piecePath } from '../../../utils/pieceSlug';
import { LINK_PLACE, linkLabel } from '../../../utils/sharedLinks';
import {
  WALL_ERRORS,
  isPieceFireKey,
  readPieceWall,
  sampleFire,
  sampleWall,
  tagLabel,
  whenSaid,
  type PieceWall,
  type WallPost,
  type WallWriter,
} from '../../../utils/pieceWall';
import ArtImage from '../../ArtImage';
import SignInModal from '../../account/SignInModal';
import { isPreview } from '../foundation/isPreview';
import { altFor } from '../workDisplay';
import { publicVenueFor } from '../../../data/v2/globe/venues';
import { atlasLightPath } from '../foundation/v2Paths';
import { fireCardSvg } from '../../../utils/fireCard';

/*
 * A piece's own wall (Adrian, 16 December 2026, after his friend's idea): a QR
 * beside a piece in a public place opens this page. The piece stands large;
 * below it, what people standing in front of it have left, and their answers
 * to each other, each under the name and tag they chose, with their links
 * where they chose to share them. Anyone can read; an account writes.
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
  guestOf: 'You are a guest of this piece',
  intro: 'Whoever holds this piece opened it to you. What you leave here stays with it, through every home it ever has.',
  keeperIntro: 'Your piece’s fire. What your guests leave here stays with it, through every home it ever has.',
  heading: 'Its fire',
  feed: 'Feed its fire',
  placeholder: 'What would you like to leave in it?',
  signIn: 'Sign in or join to feed its fire',
  empty: 'Nobody has fed it yet. Be the first.',
  closed: 'This piece’s fire is resting. Whoever holds it has not opened it to guests.',
  waitingSent: 'Thank you. Your words show once whoever holds it has read them.',
  showHolder: 'Show whoever holds it',
  keeperTitle: 'You look after this fire',
  keeperLine: 'Guests reach it by scanning the code beside the piece. Their words stay with the piece; you can take any of them down.',
  open: 'Open to guests',
  closedNow: 'Closed to guests',
  readFirst: 'Read guests’ words before they show',
  card: 'The card to stand beside it',
  cardLine: 'Print it and set it by the piece. Anyone who scans it can feed its fire.',
  cardGet: 'Download the card',
  waiting: 'Waiting for you',
  letShow: 'Let it show',
  takeDown: 'Take it down',
  marked: (n: number) => (n === 1 ? 'Marked by one guest' : `Marked by ${n} guests`),
};

const Writer: React.FC<{ writer: WallWriter; createdAt: string; small?: boolean }> = ({ writer, createdAt, small }) => (
  <div className="flex flex-col gap-0.5" data-wall-writer>
    <p className="flex flex-wrap items-baseline gap-x-2">
      <span className={`font-display text-v2-title ${small ? 'text-lg' : 'text-xl'}`}>{writer.name}</span>
      {tagLabel(writer) && <span className="font-body text-sm text-v2-brass" data-wall-tag>{tagLabel(writer)}</span>}
      <span className="font-body text-sm text-v2-ink-muted">· {whenSaid(createdAt)}</span>
    </p>
    {writer.about && <p className="font-body text-sm text-v2-ink-muted">{writer.about}</p>}
    {writer.openTo && <p className="font-body text-sm italic text-v2-ink-muted">{writer.openTo}</p>}
    {writer.links.length > 0 && (
      <ul className="flex flex-wrap gap-x-4" aria-label={`Where to find ${writer.name}`} data-wall-links>
        {writer.links.map((link) => (
          <li key={link.url}>
            <a href={link.url} target="_blank" rel="noopener noreferrer nofollow ugc" title={LINK_PLACE[link.kind]} className="v2-link font-body text-sm">
              {linkLabel(link)}
            </a>
          </li>
        ))}
      </ul>
    )}
  </div>
);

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

/** Adrian's own Instagram, as the About page names it (components/v2/about/AboutPage.tsx). */
const ADRIAN_INSTAGRAM = 'https://www.instagram.com/adrianrasmussen';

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
      const response = await account.fetchAuthed(`/api/wall/${encodeURIComponent(id)}`, { headers: { Accept: 'application/json' } });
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
    if (load.state === 'ready' && load.sample) return 'These are sample words on the preview, so nothing is sent yet.';
    const response = await account.fetchAuthed(`/api/wall/${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => null);
    if (!response) return 'The wall could not be reached. Try again in a moment.';
    if (!response.ok) {
      const code = await response.json().then((b: { error?: string }) => b.error ?? '').catch(() => '');
      return WALL_ERRORS[code] ?? 'Something went wrong. Try again in a moment.';
    }
    const done = await response.json().catch(() => ({})) as { waiting?: boolean };
    await refresh();
    if (done.waiting === true) setNotice(FIRE.waitingSent);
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
        <p className="font-body text-v2-ink-muted">This address does not name a piece. <Link className="v2-link" to="/creations">See every work</Link>.</p>
      </div>
    );
  }

  const venue = isFire ? null : publicVenueFor(art.id);
  const wall = load.state === 'ready' ? load.wall : null;
  const posts = wall?.posts ?? [];
  const keeper = wall?.keeper === true;
  const fire = wall?.fire;
  const canWrite = account.isSignedIn || (load.state === 'ready' && load.sample && fireSample === 'keeper');
  const signIn = (
    <button type="button" onClick={() => setSigningIn(true)} className="self-start v2-caps text-sm text-v2-title border border-v2-ink-muted hover:border-v2-title px-5 py-3" data-wall-sign-in>
      {isFire ? FIRE.signIn : 'Sign in or join to leave your dream'}
    </button>
  );
  const flagLabel = isFire && fire?.holder !== 'studio' ? FIRE.showHolder : 'Show the studio';
  const setFire = async (next: { open: boolean; readFirst: boolean }) => setNotice(await act({ action: 'keep-fire', ...next }));

  const actions = (p: WallPost, top: boolean) => (
    <div className="flex flex-wrap gap-x-5 gap-y-1 font-body text-sm">
      {top && (canWrite
        ? <button type="button" className="v2-link" onClick={() => setAnswering(answering === p.id ? null : p.id)}>Answer</button>
        : <button type="button" className="v2-link" onClick={() => setSigningIn(true)}>Answer</button>)}
      {p.mine && (
        <button type="button" className="text-v2-ink-muted hover:text-v2-ink underline underline-offset-4" onClick={async () => setNotice(await act({ action: 'remove', postId: p.id }))}>
          Take my words down
        </button>
      )}
      {!p.mine && canWrite && !keeper && (
        <button type="button" className="text-v2-ink-muted hover:text-v2-ink underline underline-offset-4" data-wall-flag
          onClick={async () => setNotice((await act({ action: 'flag', postId: p.id })) ?? `Thank you. ${isFire && fire?.holder !== 'studio' ? 'Whoever holds it' : 'The studio'} will look at it.`)}>
          {flagLabel}
        </button>
      )}
      {/* Whoever holds the piece looks after its fire (Adrian, 20 December 2026). */}
      {keeper && p.waiting && (
        <button type="button" className="v2-link" data-wall-keep-show onClick={async () => setNotice(await act({ action: 'keep-show', postId: p.id }))}>
          {FIRE.letShow}
        </button>
      )}
      {keeper && !p.mine && (
        <button type="button" className="text-v2-ink-muted hover:text-v2-ink underline underline-offset-4" data-wall-keep-remove
          onClick={async () => setNotice(await act({ action: 'keep-remove', postId: p.id }))}>
          {FIRE.takeDown}
        </button>
      )}
    </div>
  );

  const keeperMarks = (p: WallPost) => (keeper && (p.waiting || p.flags) ? (
    <p className="v2-data text-v2-ink-muted" data-wall-keeper-marks>
      {[p.waiting ? FIRE.waiting : null, p.flags ? FIRE.marked(p.flags) : null].filter(Boolean).join(' · ')}
    </p>
  ) : null);

  return (
    <div className="max-w-6xl mx-auto px-5 md:px-8 pt-8 pb-24 grid gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16" data-v2="wall">
      {/* The piece stands large; on a wide screen it stays in view while you read. */}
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
        {/* Someone has just scanned the QR beside the piece (Adrian, 23:41 16 December:
            "they can scan in a QR and start to understand what this grid is and get to
            share their dreams as well as follow me, follow the project, log into the
            ecosystem"). Where they stand, what the grid is, then the four ways in. */}
        <header className="flex flex-col gap-4" data-wall-arrival>
          {venue && <p className="v2-data text-v2-ink-muted" data-wall-venue>You are standing in front of it · {venue.venue}, {venue.city}</p>}
          {isFire && !keeper && <p className="v2-data text-v2-ink-muted" data-wall-guest>{FIRE.guestOf}</p>}
          <h1 id="wall-heading" className="v2-heading">{art.title}</h1>
          <p className="v2-reading text-v2-ink" data-wall-grid>
            We are drawn to these pieces by resonance. The people who hold them are connected by something that cannot be spoken, and the globe is where that shows: a resonant grid across the planet, people who cherish what these pieces hold.
            {isFire && ' Meaning is made by putting love into something. When you feed the fire, the fire grows. And everything placed inside a piece lives with it beyond any of our lives.'}
          </p>
          <p className="v2-reading text-v2-ink-muted" data-wall-intro>
            {isFire ? (keeper ? FIRE.keeperIntro : FIRE.intro) : 'This piece is one light in it. Leave your dream here, read what others left, and answer each other.'}
          </p>
        </header>

        <nav aria-label="Ways in" className="grid grid-cols-1 sm:grid-cols-2 gap-3" data-wall-ways>
          <a href="#leave" className="v2-wall-way" data-wall-way="dream"><span className="v2-wall-way-name">{isFire ? FIRE.feed : 'Leave your dream'}</span><span className="v2-wall-way-line">Your words stay with this piece</span></a>
          <Link to={atlasLightPath(art.id)} className="v2-wall-way" data-wall-way="grid"><span className="v2-wall-way-name">See the grid</span><span className="v2-wall-way-line">Every piece, a light on the planet</span></Link>
          <a href={ADRIAN_INSTAGRAM} target="_blank" rel="noopener noreferrer" className="v2-wall-way" data-wall-way="follow"><span className="v2-wall-way-name">Follow Adrian</span><span className="v2-wall-way-line">Instagram · @adrianrasmussen</span></a>
          {canWrite
            ? <Link to="/" className="v2-wall-way" data-wall-way="enter"><span className="v2-wall-way-name">Into the website</span><span className="v2-wall-way-line">The works, the making, the studio</span></Link>
            : <button type="button" onClick={() => setSigningIn(true)} className="v2-wall-way text-left" data-wall-way="join"><span className="v2-wall-way-name">Join</span><span className="v2-wall-way-line">One account for the whole website</span></button>}
        </nav>

        {keeper && fire && (
          <section aria-labelledby="keeper-heading" className="flex flex-col gap-4 border border-v2-line p-5 md:p-6" data-wall-keeper>
            <h2 id="keeper-heading" className="v2-data text-v2-ink">{FIRE.keeperTitle}</h2>
            <p className="font-body text-sm text-v2-ink-muted">{FIRE.keeperLine}</p>
            <div className="flex flex-wrap gap-3" role="group" aria-label={FIRE.open}>
              <button type="button" aria-pressed={fire.open} data-wall-keep-open={fire.open ? 'open' : 'closed'}
                className={`v2-caps text-xs px-4 py-2 border ${fire.open ? 'border-v2-title text-v2-title' : 'border-v2-line text-v2-ink-muted'}`}
                onClick={() => setFire({ open: !fire.open, readFirst: fire.readFirst })}>
                {fire.open ? FIRE.open : FIRE.closedNow}
              </button>
              <label className="flex items-center gap-2 font-body text-sm text-v2-ink">
                <input type="checkbox" checked={fire.readFirst} data-wall-keep-read-first className="accent-current"
                  onChange={(e) => setFire({ open: fire.open, readFirst: e.target.checked })} />
                {FIRE.readFirst}
              </label>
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

        <div id="leave" className="flex flex-col gap-4 scroll-mt-24">
          <h2 className="v2-data text-v2-ink-muted">{isFire ? FIRE.heading : 'Its wall'}</h2>
          {canWrite
            ? <Compose label={isFire ? FIRE.feed : 'Leave your dream'} placeholder={isFire ? FIRE.placeholder : 'What do you dream of, standing here?'} onSend={(body) => act({ action: 'post', body })} />
            : signIn}
        </div>
        {notice && <p className="font-body text-sm text-v2-ink" role="status">{notice}</p>}
        {load.state === 'ready' && load.sample && <span className="v2-sample-stamp self-start" data-sample-stamp data-honest-label="placeholder">Sample</span>}
        {load.state === 'closed' && <p className="font-body text-v2-ink-muted" data-wall-closed>{isFire ? FIRE.closed : 'This wall is not open yet.'}</p>}

        {load.state === 'ready' && (posts.length ? (
          <ol className="flex flex-col" data-wall-posts>
            {posts.map((p) => (
              <li key={p.id} className="py-7 border-t border-v2-line flex flex-col gap-4" data-wall-post={p.id}>
                {keeperMarks(p)}
                <Writer writer={p.writer} createdAt={p.createdAt} />
                <p className="v2-reading text-v2-ink whitespace-pre-line">{p.body}</p>
                {actions(p, true)}
                {(p.answers.length > 0 || answering === p.id) && (
                  <ol className="flex flex-col gap-5 border-l border-v2-line pl-5 ml-1" data-wall-answers>
                    {p.answers.map((a) => (
                      <li key={a.id} className="flex flex-col gap-2" data-wall-answer={a.id}>
                        {keeperMarks(a)}
                        <Writer writer={a.writer} createdAt={a.createdAt} small />
                        <p className="font-body text-v2-ink whitespace-pre-line leading-relaxed">{a.body}</p>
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
                            const failed = await act({ action: 'post', body, parentId: p.id });
                            if (!failed) setAnswering(null);
                            return failed;
                          }}
                        />
                      </li>
                    )}
                  </ol>
                )}
              </li>
            ))}
          </ol>
        ) : <p className="font-body text-lg text-v2-ink-muted" data-wall-empty>{isFire ? FIRE.empty : 'Nobody has left words here yet. Be the first.'}</p>)}
      </section>

      {signingIn && <SignInModal onClose={() => setSigningIn(false)} onSignedIn={() => { setSigningIn(false); void refresh(); }} />}
    </div>
  );
};

export default WallPage;
