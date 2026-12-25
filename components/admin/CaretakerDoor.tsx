import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { AdminAlert, AdminEmptyState, AdminPage, AdminPageHeader, AdminSection } from './AdminPage';
import { IdentityCheckNote } from './IdentityCheckNote';

/**
 * The door, studio side (canon/why/totality.md 8.3, ticket G3). People who
 * live with one of Adrian's pieces and wrote through "Do you live with one of
 * these?". Nothing is registered until he says so. "Welcome this piece" is his
 * yes: it registers the original (a new registry artwork when it was never on
 * file), invites their email and sends his letter with the personal link, and
 * their acceptance puts it in their name and lights it. He can instead open a
 * reconnection (the Verified sales case) or set it aside. A photograph is not
 * proof; his yes is.
 */
type DoorRequest = {
  requestId: string;
  artworkId: string;
  inCatalogue: boolean;
  artworkTitle: string;
  pieceTitle: string | null;
  pieceSize: string | null;
  livesCity: string | null;
  photoCount: number;
  welcomed: { keeperPieceId: string; artworkId: string; invitationId: string | null; letter: 'sent' | 'not_sent' } | null;
  name: string;
  email: string;
  cameWhen: string | null;
  cameWhere: string | null;
  story: string | null;
  hasPhoto: boolean;
  /** what they chose to show on the globe */
  shown?: 'shown' | 'removed' | null;
  status: 'new' | 'opened' | 'set_aside' | 'welcomed';
  reconnectionCaseId: string | null;
  createdAt: string;
};

type WelcomeResult = {
  requestId: string;
  ownershipCode: string | null;
  publicCode: string | null;
  link: string | null;
  letter: { deliveryStatus?: string; held?: boolean } | null;
  replayed: boolean;
  /** the letter went again for a piece that was already welcomed */
  again?: boolean;
};

const LETTER_WORDS: Record<string, string> = {
  sent: 'The letter is on its way.',
  not_configured: 'Email is not set up here, so no letter went. Send them the link yourself.',
  failed: 'The letter did not send. Send them the link yourself.',
};

const buttonClass = 'btn btn-outline';
/** What an erased request carries in place of an email (functions/api/_lib/personalDataErasure.js). */
const ERASED_EMAIL = 'erased@erased.invalid';
const inputClass = 'border border-wood-300 bg-surface-page px-3 py-2 font-body text-sm text-wood-900';
const STATUS_WORDS: Record<DoorRequest['status'], string> = { new: 'new', opened: 'reconnection opened', set_aside: 'set aside', welcomed: 'welcomed' };

async function call(url: string, init?: RequestInit) {
  const response = await fetch(url, { credentials: 'include', ...init });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data?.ok === false) throw new Error(typeof data?.error === 'string' ? data.error : `http_${response.status}`);
  return data;
}

const CaretakerDoor: React.FC = () => {
  const [rows, setRows] = useState<DoorRequest[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [photo, setPhoto] = useState<{ id: string; urls: string[] } | null>(null);
  const [welcoming, setWelcoming] = useState<{ requestId: string; inCatalogue: boolean; artworkId: string; title: string } | null>(null);
  const [welcomed, setWelcomed] = useState<WelcomeResult | null>(null);
  const [erasing, setErasing] = useState<{ requestId: string; reason: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await call('/api/admin/caretaker-door');
      setRows(Array.isArray(data.requests) ? data.requests : []);
    } catch (caught) {
      setError(caught instanceof Error && caught.message === 'registry_locked'
        ? 'Unlock the registry to read the door.'
        : 'The door could not be read right now.');
    }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => () => { photo?.urls.forEach((u) => URL.revokeObjectURL(u)); }, [photo]);

  const act = async (requestId: string, body: Record<string, unknown>) => {
    setBusy(requestId);
    setError('');
    try {
      await call('/api/admin/caretaker-door', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, requestId }),
      });
      await load();
    } catch {
      setError('That did not go through. Try again.');
    } finally {
      setBusy('');
    }
  };

  // Erasing what a person sent (migration 060): asked for by them, final.
  const erase = async () => {
    if (!erasing || !erasing.reason.trim()) return;
    setBusy(erasing.requestId);
    setError('');
    try {
      await call('/api/admin/erasures', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'door_request', id: erasing.requestId, reason: erasing.reason.trim() }),
      });
      setErasing(null);
      setPhoto(null);
      await load();
    } catch (caught) {
      setError(caught instanceof Error && caught.message === 'erase_not_ready'
        ? 'Erasing is not switched on for this database yet.'
        : 'That did not go through. Try again.');
    } finally {
      setBusy('');
    }
  };

  const showPhotos = async (row: DoorRequest) => {
    try {
      const urls: string[] = [];
      for (let index = 0; index < Math.max(1, row.photoCount); index += 1) {
        const response = await fetch(`/api/admin/caretaker-door?photo=${encodeURIComponent(row.requestId)}&index=${index}`, { credentials: 'include' });
        if (!response.ok) throw new Error();
        urls.push(URL.createObjectURL(await response.blob()));
      }
      setPhoto({ id: row.requestId, urls });
    } catch {
      setError('The photographs could not be opened.');
    }
  };

  const startWelcome = async (row: DoorRequest) => {
    setWelcomed(null);
    if (row.inCatalogue) {
      setWelcoming({ requestId: row.requestId, inCatalogue: true, artworkId: row.artworkId, title: row.artworkTitle });
      return;
    }
    let suggested = '';
    try {
      suggested = (await call('/api/admin/caretaker-door?suggestId=1')).artworkId ?? '';
    } catch { /* he can type one */ }
    setWelcoming({ requestId: row.requestId, inCatalogue: false, artworkId: suggested, title: row.pieceTitle ?? '' });
  };

  const welcome = async () => {
    if (!welcoming) return;
    setBusy(welcoming.requestId);
    setError('');
    try {
      const artwork = welcoming.inCatalogue
        ? { artworkId: welcoming.artworkId }
        : { newArtwork: { id: welcoming.artworkId.trim().toUpperCase(), title: welcoming.title.trim() } };
      const data = await call('/api/admin/caretaker-door', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'welcome', requestId: welcoming.requestId, artwork }),
      });
      setWelcomed({
        requestId: welcoming.requestId,
        ownershipCode: data.ownershipCode ?? null,
        publicCode: data.publicCode ?? null,
        link: data.link ?? null,
        letter: data.letter ?? null,
        replayed: Boolean(data.replayed),
      });
      setWelcoming(null);
      await load();
    } catch (caught) {
      const code = caught instanceof Error ? caught.message : '';
      setError(code === 'registry_locked' ? 'Unlock the registry first.' : code === 'door_not_ready' ? 'The database update for the door (059) is not applied here yet.' : `That did not go through (${code || 'unknown'}). Nothing was half done; try again.`);
    } finally {
      setBusy('');
    }
  };

  // The letter did not go, and its personal link went with it: a new one, for the same email.
  const inviteAgain = async (requestId: string) => {
    setBusy(requestId);
    setError('');
    setWelcomed(null);
    try {
      const data = await call('/api/admin/caretaker-door', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'inviteAgain', requestId }),
      });
      setWelcomed({ requestId, ownershipCode: null, publicCode: null, link: data.link ?? null, letter: data.letter ?? null, replayed: false, again: true });
    } catch (caught) {
      const code = caught instanceof Error ? caught.message : '';
      setError(code === 'registry_locked' ? 'Unlock the registry first.'
        : code === 'invitation_used' || code === 'piece_already_held' ? 'They have already accepted this piece.'
          : 'That did not go through. Try again.');
    } finally {
      await load();
      setBusy('');
    }
  };

  return (
    <AdminPage width="medium">
      <AdminPageHeader
        eyebrow="Collector registry"
        title="The door"
        description="People who live with one of your pieces and showed it to you. Nothing is registered until you welcome it: that registers the piece, invites them and sends your letter."
      />
      {error && <AdminAlert tone="error" live>{error}</AdminAlert>}
      <AdminSection title="Requests">
        {rows.length === 0 ? (
          <AdminEmptyState title="No one has written yet" description="Requests from the door appear here, newest first." />
        ) : (
          <div className="divide-y divide-wood-200 border-y border-wood-200">
            {rows.map((row) => (
              <article key={row.requestId} className="py-5 flex flex-col gap-3">
                <div>
                  <p className="font-serif text-xl text-wood-900">{row.artworkTitle}</p>
                  <p className="font-body text-sm text-wood-700 mt-1">
                    {row.inCatalogue ? row.artworkId : 'Not in the catalogue'}
                    {row.pieceSize ? ` · ${row.pieceSize}` : ''}
                    {row.livesCity ? ` · lives in ${row.livesCity}` : ''}
                  </p>
                  <p className="font-body text-sm text-wood-700 mt-1">
                    {row.name} · {row.email} · {STATUS_WORDS[row.status]} · {new Date(row.createdAt).toLocaleDateString()}
                  </p>
                  {(row.cameWhen || row.cameWhere) && (
                    <p className="font-body text-sm text-wood-700 mt-1">{[row.cameWhen, row.cameWhere].filter(Boolean).join(' · ')}</p>
                  )}
                  {row.story && <p className="font-body text-sm text-wood-800 mt-2 whitespace-pre-wrap">{row.story}</p>}
                </div>
                {row.shown && (
                  <p className="font-body text-sm text-wood-800" data-door-shown={row.shown}>
                    {row.shown === 'removed'
                      ? 'You took their photograph and story off the globe.'
                      : 'They chose to show their photograph, when and where, and their story on the globe, once they have claimed it.'}{' '}
                    <button type="button" className="underline underline-offset-4" disabled={busy === row.requestId}
                      onClick={() => void act(row.requestId, { action: 'takeDown', removed: row.shown !== 'removed' })}>
                      {row.shown === 'removed' ? 'Put it back' : 'Take it off'}
                    </button>
                  </p>
                )}
                {photo?.id === row.requestId && (
                  <div className="grid grid-cols-2 gap-3 max-w-lg">
                    {photo.urls.map((url, i) => <img key={url} src={url} alt={`Their photograph ${i + 1} of ${row.artworkTitle}`} className="w-full" />)}
                  </div>
                )}
                {welcomed?.requestId === row.requestId && (
                  <AdminAlert tone="success" live>
                    {welcomed.again ? 'New invitation made.' : welcomed.replayed ? 'Already welcomed.' : 'Welcomed and registered.'}{' '}
                    {welcomed.letter?.held
                      ? 'This is the preview, so the letter was held: only test addresses get mail here.'
                      : welcomed.letter?.deliveryStatus ? LETTER_WORDS[welcomed.letter.deliveryStatus] ?? '' : ''}
                    {welcomed.ownershipCode && <> Ownership code, shown once: <strong>{welcomed.ownershipCode}</strong>.</>}
                    {welcomed.link && <> Their personal link, shown once: <span className="break-all">{welcomed.link}</span></>}
                  </AdminAlert>
                )}
                {row.welcomed && <IdentityCheckNote keeperPieceId={row.welcomed.keeperPieceId} />}
                {row.welcomed?.letter === 'not_sent' && row.email !== ERASED_EMAIL && welcomed?.requestId !== row.requestId && (
                  <p className="font-body text-sm text-wood-800" data-door-letter="not_sent">
                    The letter did not go, so they have no link yet.
                  </p>
                )}
                {welcoming?.requestId === row.requestId && (
                  <div className="flex flex-col gap-3 border border-wood-200 p-4" data-door-welcome>
                    <p className="font-body text-sm text-wood-800">
                      {welcoming.inCatalogue
                        ? `Registers this original of ${welcoming.title} as one of a kind, invites ${row.email} and sends your letter.`
                        : `Adds it to the registry as a new one-of-a-kind work, invites ${row.email} and sends your letter.`}
                    </p>
                    {!welcoming.inCatalogue && (
                      <div className="flex flex-wrap gap-3">
                        <label className="flex flex-col gap-1 font-body text-sm text-wood-700">
                          Registry id
                          <input className={inputClass} value={welcoming.artworkId}
                            onChange={(e) => setWelcoming({ ...welcoming, artworkId: e.target.value })} />
                        </label>
                        <label className="flex flex-col gap-1 font-body text-sm text-wood-700 flex-1 min-w-48">
                          Title
                          <input className={inputClass} value={welcoming.title}
                            onChange={(e) => setWelcoming({ ...welcoming, title: e.target.value })} />
                          This title is public, on the globe and the piece's own page.
                        </label>
                      </div>
                    )}
                    <div className="flex flex-wrap gap-3">
                      <button type="button" className="btn btn-primary" disabled={busy === row.requestId
                        || (!welcoming.inCatalogue && (!/^[A-Z]{2,3}-[0-9]{3}$/i.test(welcoming.artworkId.trim()) || !welcoming.title.trim()))}
                        onClick={() => void welcome()}>Welcome this piece</button>
                      <button type="button" className={buttonClass} onClick={() => setWelcoming(null)}>Not yet</button>
                    </div>
                  </div>
                )}
                <div className="flex flex-wrap gap-3">
                  {row.hasPhoto && photo?.id !== row.requestId && (
                    <button type="button" className={buttonClass} onClick={() => void showPhotos(row)}>
                      {row.photoCount > 1 ? `See their ${row.photoCount} photographs` : 'See their photograph'}
                    </button>
                  )}
                  {!row.welcomed && row.email !== ERASED_EMAIL && welcoming?.requestId !== row.requestId && row.status !== 'opened' && (
                    <button type="button" className={buttonClass} disabled={busy === row.requestId}
                      onClick={() => void startWelcome(row)}>Welcome this piece</button>
                  )}
                  {!row.welcomed && row.email !== ERASED_EMAIL && row.status !== 'opened' && row.inCatalogue && (
                    <button type="button" className={buttonClass} disabled={busy === row.requestId}
                      onClick={() => void act(row.requestId, { action: 'open' })}>Open a reconnection</button>
                  )}
                  {!row.welcomed && row.status === 'new' && (
                    <button type="button" className={buttonClass} disabled={busy === row.requestId}
                      onClick={() => void act(row.requestId, { action: 'setAside', aside: true })}>Set aside</button>
                  )}
                  {row.welcomed?.letter === 'not_sent' && row.email !== ERASED_EMAIL && (
                    <button type="button" className={buttonClass} disabled={busy === row.requestId}
                      onClick={() => void inviteAgain(row.requestId)}>Make a new invitation</button>
                  )}
                  {row.status === 'set_aside' && (
                    <button type="button" className={buttonClass} disabled={busy === row.requestId}
                      onClick={() => void act(row.requestId, { action: 'setAside', aside: false })}>Bring it back</button>
                  )}
                  {row.status === 'opened' && (
                    <Link className={buttonClass} to="/admin/collector-sales">Go to the reconnection</Link>
                  )}
                  {row.email !== ERASED_EMAIL && erasing?.requestId !== row.requestId && (
                    <button type="button" className={buttonClass} disabled={busy === row.requestId}
                      onClick={() => setErasing({ requestId: row.requestId, reason: '' })}>Erase what they sent</button>
                  )}
                </div>
                {erasing?.requestId === row.requestId && (
                  <div className="mt-4 flex flex-col gap-3">
                    <p className="font-body text-sm text-wood-800">
                      This removes their name, email, words and photographs for good. The request stays in the list as erased. Use it when they ask you to.
                    </p>
                    <label className="flex flex-col gap-1 font-label text-xs uppercase tracking-wide text-wood-700">
                      Why (kept privately)
                      <input className={inputClass} value={erasing.reason} maxLength={500}
                        onChange={(event) => setErasing({ requestId: row.requestId, reason: event.target.value })} />
                    </label>
                    <div className="flex flex-wrap gap-3">
                      <button type="button" className="btn btn-primary" disabled={busy === row.requestId || !erasing.reason.trim()}
                        onClick={() => void erase()}>Erase for good</button>
                      <button type="button" className={buttonClass} onClick={() => setErasing(null)}>Not now</button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </AdminSection>
    </AdminPage>
  );
};

export default CaretakerDoor;
