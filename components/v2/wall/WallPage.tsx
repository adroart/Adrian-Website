import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { useAccount } from '../../../lib/account/useAccount';
import { piecePath } from '../../../utils/pieceSlug';
import { LINK_PLACE, linkLabel } from '../../../utils/sharedLinks';
import {
  WALL_ERRORS,
  readPieceWall,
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

/*
 * A piece's own wall (Adrian, 16 December 2026, after his friend's idea): a QR
 * beside a piece in a public place opens this page. The piece stands large;
 * below it, what people standing in front of it have left, and their answers
 * to each other, each under the name and tag they chose, with their links
 * where they chose to share them. Anyone can read; an account writes.
 *
 * The words of this page are stand-ins until Adrian writes his.
 */

const archiveById = new Map(FULL_ARCHIVE.map((art) => [art.id, art]));

type Load = { state: 'loading' } | { state: 'ready'; wall: PieceWall; sample: boolean } | { state: 'closed' };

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
  const art = archiveById.get(id);
  const preview = isPreview();
  const account = useAccount();
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [answering, setAnswering] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useMetaTags({
    title: art ? `${art.title}: its wall` : 'A piece’s wall',
    description: art ? `What people standing in front of ${art.title} have left, and their answers to each other.` : 'A piece’s wall.',
  });

  const refresh = useCallback(async () => {
    if (!art) return;
    try {
      const response = await account.fetchAuthed(`/api/wall/${encodeURIComponent(art.id)}`, { headers: { Accept: 'application/json' } });
      const wall = response.ok ? readPieceWall(await response.json()) : null;
      if (wall && (wall.posts.length || !preview)) setLoad({ state: 'ready', wall, sample: false });
      else if (preview) setLoad({ state: 'ready', wall: sampleWall(art.id), sample: true });
      else setLoad({ state: 'closed' });
    } catch {
      setLoad(preview ? { state: 'ready', wall: sampleWall(art.id), sample: true } : { state: 'closed' });
    }
  }, [art, preview, account]);

  useEffect(() => { void refresh(); }, [refresh]);

  const act = useCallback(async (payload: Record<string, unknown>): Promise<string | null> => {
    if (!art) return 'wall_not_found';
    if (load.state === 'ready' && load.sample) return 'These are sample words on the preview, so nothing is sent yet.';
    const response = await account.fetchAuthed(`/api/wall/${encodeURIComponent(art.id)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
    }).catch(() => null);
    if (!response) return 'The wall could not be reached. Try again in a moment.';
    if (!response.ok) {
      const code = await response.json().then((b: { error?: string }) => b.error ?? '').catch(() => '');
      return WALL_ERRORS[code] ?? 'Something went wrong. Try again in a moment.';
    }
    await refresh();
    return null;
  }, [art, account, load, refresh]);

  if (!art) {
    return (
      <div className="max-w-3xl mx-auto px-5 md:px-8 py-24 flex flex-col gap-4" data-v2="wall">
        <h1 className="v2-heading">No wall here</h1>
        <p className="font-body text-v2-ink-muted">This address does not name a piece. <Link className="v2-link" to="/creations">See every work</Link>.</p>
      </div>
    );
  }

  const venue = publicVenueFor(art.id);
  const posts = load.state === 'ready' ? load.wall.posts : [];
  const canWrite = account.isSignedIn;
  const signIn = (
    <button type="button" onClick={() => setSigningIn(true)} className="self-start v2-caps text-sm text-v2-title border border-v2-ink-muted hover:border-v2-title px-5 py-3" data-wall-sign-in>
      Sign in or join to leave your dream
    </button>
  );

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
      {!p.mine && canWrite && (
        <button type="button" className="text-v2-ink-muted hover:text-v2-ink underline underline-offset-4" data-wall-flag
          onClick={async () => setNotice((await act({ action: 'flag', postId: p.id })) ?? 'Thank you. The studio will look at it.')}>
          Show the studio
        </button>
      )}
    </div>
  );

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
          <h1 id="wall-heading" className="v2-heading">{art.title}</h1>
          <p className="v2-reading text-v2-ink" data-wall-grid>
            We are drawn to these pieces by resonance. The people who hold them are connected by something that cannot be spoken, and the globe is where that shows: a resonant grid across the planet, people who cherish what these pieces hold.
          </p>
          <p className="v2-reading text-v2-ink-muted" data-wall-intro>
            This piece is one light in it. Leave your dream here, read what others left, and answer each other.
          </p>
        </header>

        <nav aria-label="Ways in" className="grid grid-cols-1 sm:grid-cols-2 gap-3" data-wall-ways>
          <a href="#leave" className="v2-wall-way" data-wall-way="dream"><span className="v2-wall-way-name">Leave your dream</span><span className="v2-wall-way-line">Your words stay with this piece</span></a>
          <Link to={atlasLightPath(art.id)} className="v2-wall-way" data-wall-way="grid"><span className="v2-wall-way-name">See the grid</span><span className="v2-wall-way-line">Every piece, a light on the planet</span></Link>
          <a href={ADRIAN_INSTAGRAM} target="_blank" rel="noopener noreferrer" className="v2-wall-way" data-wall-way="follow"><span className="v2-wall-way-name">Follow Adrian</span><span className="v2-wall-way-line">Instagram · @adrianrasmussen</span></a>
          {canWrite
            ? <Link to="/" className="v2-wall-way" data-wall-way="enter"><span className="v2-wall-way-name">Into the website</span><span className="v2-wall-way-line">The works, the making, the studio</span></Link>
            : <button type="button" onClick={() => setSigningIn(true)} className="v2-wall-way text-left" data-wall-way="join"><span className="v2-wall-way-name">Join</span><span className="v2-wall-way-line">One account for the whole website</span></button>}
        </nav>

        <div id="leave" className="flex flex-col gap-4 scroll-mt-24">
          <h2 className="v2-data text-v2-ink-muted">Its wall</h2>
          {canWrite
            ? <Compose label="Leave your dream" placeholder="What do you dream of, standing here?" onSend={(body) => act({ action: 'post', body })} />
            : signIn}
        </div>
        {notice && <p className="font-body text-sm text-v2-ink" role="status">{notice}</p>}
        {load.state === 'ready' && load.sample && <span className="v2-sample-stamp self-start" data-sample-stamp data-honest-label="placeholder">Sample</span>}
        {load.state === 'closed' && <p className="font-body text-v2-ink-muted" data-wall-closed>This wall is not open yet.</p>}

        {load.state === 'ready' && (posts.length ? (
          <ol className="flex flex-col" data-wall-posts>
            {posts.map((p) => (
              <li key={p.id} className="py-7 border-t border-v2-line flex flex-col gap-4" data-wall-post={p.id}>
                <Writer writer={p.writer} createdAt={p.createdAt} />
                <p className="v2-reading text-v2-ink whitespace-pre-line">{p.body}</p>
                {actions(p, true)}
                {(p.answers.length > 0 || answering === p.id) && (
                  <ol className="flex flex-col gap-5 border-l border-v2-line pl-5 ml-1" data-wall-answers>
                    {p.answers.map((a) => (
                      <li key={a.id} className="flex flex-col gap-2" data-wall-answer={a.id}>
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
        ) : <p className="font-body text-lg text-v2-ink-muted" data-wall-empty>Nobody has left words here yet. Be the first.</p>)}
      </section>

      {signingIn && <SignInModal onClose={() => setSigningIn(false)} onSignedIn={() => { setSigningIn(false); void refresh(); }} />}
    </div>
  );
};

export default WallPage;
