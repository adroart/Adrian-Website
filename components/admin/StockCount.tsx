import React, { useCallback, useEffect, useMemo, useState } from 'react';

import { FULL_ARCHIVE } from '../../data/mockData';
import { sizesOf } from '../../utils/originals';
import { FindByName } from './FindByName';
import { AdminAlert, AdminEmptyState, AdminPage, AdminPageHeader, AdminSection } from './AdminPage';

/**
 * Stock, studio side (migration 053, plan item B1a; registry link 061, system
 * audit finding 6). Every row is one real object Adrian has counted. The public
 * pages never say "available" without a row here. When a piece is registered to
 * a caretaker, this is where he says which counted original went, so the page
 * stops offering it.
 */
type Status = 'available' | 'reserved' | 'collected' | 'withdrawn';

type Original = {
  id: string;
  artworkId: string;
  size: string;
  status: Status;
  dispatchRegion: string | null;
  note: string;
  keeperPieceId: string | null;
  confirmedAt: number;
};

type Registered = { keeperPieceId: string; artworkId: string; number: number; registeredAt: string | null; held: boolean };

const STATUS_WORDS: Record<Status, string> = {
  available: 'Available',
  reserved: 'Reserved',
  collected: 'Collected',
  withdrawn: 'Withdrawn',
};

const ERROR_WORDS: Record<string, string> = {
  stock_link_not_ready: 'Linking stock to a registered piece is not switched on here yet (migration 061).',
  piece_already_linked: 'That registered piece already has a counted original.',
  piece_is_another_artwork: 'That registered piece is a different artwork.',
  invalid_artwork: 'That artwork id is not in the catalogue.',
  invalid_size: 'That size is not one of this artwork’s sizes.',
};

async function call(url: string, init?: RequestInit) {
  const response = await fetch(url, { credentials: 'include', ...init });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data?.ok === false) throw new Error(typeof data?.error === 'string' ? data.error : `http_${response.status}`);
  return data;
}

const pieceWords = (piece: Registered) =>
  `number ${piece.number}${piece.held ? ', with its keeper' : ', registered'}`;

const StockCount: React.FC = () => {
  // Made here, not once for the whole visit: a work added in Studio a moment ago can be counted at once.
  const titles = useMemo(() => new Map(FULL_ARCHIVE.map((art) => [art.id, art])), []);
  const works = useMemo(() => FULL_ARCHIVE.map((art) => ({ value: art.id, title: art.title, note: art.id })), []);
  const [originals, setOriginals] = useState<Original[]>([]);
  const [registered, setRegistered] = useState<Registered[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [artworkId, setArtworkId] = useState('');
  const [size, setSize] = useState('');
  const [status, setStatus] = useState<Status>('available');
  const [region, setRegion] = useState('');
  const [note, setNote] = useState('');

  const load = useCallback(async () => {
    try {
      const data = await call('/api/admin/originals');
      setOriginals(data.originals ?? []);
      setRegistered(data.registered ?? []);
      setError('');
    } catch {
      setError('The stock record could not be read.');
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const chosen = titles.get(artworkId.trim());
  const sizes = useMemo(() => (chosen ? sizesOf(chosen) : []), [chosen]);
  useEffect(() => { setSize(sizes[0] ?? ''); }, [sizes]);

  const linked = useMemo(() => new Set(originals.map((o) => o.keeperPieceId).filter(Boolean)), [originals]);

  /** Registered pieces with no counted original named, whose artwork still has one on offer. */
  const stale = useMemo(
    () => registered
      .filter((piece) => !linked.has(piece.keeperPieceId))
      .map((piece) => ({
        piece,
        candidates: originals.filter((o) => o.artworkId === piece.artworkId && !o.keeperPieceId && (o.status === 'available' || o.status === 'reserved')),
      }))
      .filter((entry) => entry.candidates.length > 0),
    [registered, originals, linked],
  );

  const write = async (key: string, method: 'POST' | 'PATCH', body: unknown) => {
    setBusy(key);
    setError('');
    try {
      await call('/api/admin/originals', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      await load();
      return true;
    } catch (caught) {
      const code = caught instanceof Error ? caught.message : '';
      setError(ERROR_WORDS[code] ?? 'That did not save. Nothing was changed.');
      return false;
    } finally {
      setBusy('');
    }
  };

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    const ok = await write('add', 'POST', { artworkId: artworkId.trim(), size, status, dispatchRegion: region, note });
    if (ok) { setNote(''); setRegion(''); }
  };

  const field = 'border border-wood-300 bg-transparent px-3 py-2 font-body text-sm text-wood-900';
  const label = 'flex flex-col gap-1 font-label text-xs uppercase tracking-wide text-wood-700';

  return (
    <AdminPage width="medium">
      <AdminPageHeader
        eyebrow="Sales"
        title="Stock"
        description="Every real object you have counted. The site never says a piece is available without a row here, and made to order needs no row."
      />
      {error && <AdminAlert tone="error" live>{error}</AdminAlert>}

      {stale.length > 0 && (
        <AdminSection
          title="Registered, still on offer"
          description="These pieces are registered to a keeper, yet a counted original of the same artwork still shows on the site. Say which one went."
        >
          <div className="divide-y divide-wood-200 border-y border-wood-200">
            {stale.map(({ piece, candidates }) => (
              <div key={piece.keeperPieceId} className="py-4 flex flex-col gap-2">
                <p className="font-body text-sm text-wood-900">
                  {titles.get(piece.artworkId)?.title ?? piece.artworkId} · {piece.artworkId} · {pieceWords(piece)}
                </p>
                <div className="flex flex-wrap gap-2">
                  {candidates.map((o) => (
                    <button
                      key={o.id}
                      type="button"
                      className="btn btn-outline"
                      disabled={busy === o.id}
                      onClick={() => void write(o.id, 'PATCH', { id: o.id, keeperPieceId: piece.keeperPieceId })}
                    >
                      It was the {o.size}{o.dispatchRegion ? ` in ${o.dispatchRegion}` : ''}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </AdminSection>
      )}

      <AdminSection title="Add a counted original">
        <form onSubmit={add} className="grid gap-4 sm:grid-cols-2">
          <div className={label}>
            <label htmlFor="stock-artwork">Artwork</label>
            <FindByName id="stock-artwork" className={field} options={works} value={artworkId} onChange={setArtworkId} placeholder="Its name, or UL-102" />
          </div>
          <label className={label}>
            Size
            <select className={field} value={size} onChange={(e) => setSize(e.target.value)} disabled={!chosen} required>
              {sizes.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </label>
          <label className={label}>
            State
            <select className={field} value={status} onChange={(e) => setStatus(e.target.value as Status)}>
              {(Object.keys(STATUS_WORDS) as Status[]).map((s) => <option key={s} value={s}>{STATUS_WORDS[s]}</option>)}
            </select>
          </label>
          <label className={label}>
            Where it ships from (shown publicly)
            <input className={field} value={region} onChange={(e) => setRegion(e.target.value)} placeholder="Bali" />
          </label>
          <label className={`${label} sm:col-span-2`}>
            Private note
            <input className={field} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
          </label>
          <div className="sm:col-span-2 flex items-center gap-4">
            <button type="submit" className="btn btn-primary" disabled={!chosen || !size || busy === 'add'}>Add it</button>
            {chosen && <span className="font-body text-sm text-wood-700">{chosen.title}</span>}
          </div>
        </form>
      </AdminSection>

      <AdminSection title="Counted">
        {loaded && originals.length === 0 ? (
          <AdminEmptyState title="Nothing counted yet" description="Until a piece has a row here, its page asks visitors to confirm availability with you." />
        ) : (
          <div className="divide-y divide-wood-200 border-y border-wood-200">
            {originals.map((o) => {
              const went = registered.find((piece) => piece.keeperPieceId === o.keeperPieceId);
              const open = registered.filter((piece) => piece.artworkId === o.artworkId && !linked.has(piece.keeperPieceId));
              return (
                <article key={o.id} className="py-4 flex flex-col gap-2">
                  <p className="font-serif text-lg text-wood-900">{titles.get(o.artworkId)?.title ?? o.artworkId}</p>
                  <p className="font-body text-sm text-wood-700">
                    {o.artworkId} · {o.size} · {STATUS_WORDS[o.status]}
                    {o.dispatchRegion ? ` · ${o.dispatchRegion}` : ''}
                    {' · counted '}{new Date(o.confirmedAt * 1000).toLocaleDateString()}
                  </p>
                  {o.note && <p className="font-body text-sm text-wood-700">{o.note}</p>}
                  {o.keeperPieceId && (
                    <p className="font-body text-sm text-wood-800">
                      Went to registered piece {went ? pieceWords(went) : o.keeperPieceId}.
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      className={field}
                      aria-label={`State of ${o.artworkId} ${o.size}`}
                      value={o.status}
                      disabled={busy === o.id}
                      onChange={(e) => void write(o.id, 'PATCH', { id: o.id, status: e.target.value })}
                    >
                      {(Object.keys(STATUS_WORDS) as Status[]).map((s) => <option key={s} value={s}>{STATUS_WORDS[s]}</option>)}
                    </select>
                    {!o.keeperPieceId && open.map((piece) => (
                      <button
                        key={piece.keeperPieceId}
                        type="button"
                        className="btn btn-outline"
                        disabled={busy === o.id}
                        onClick={() => void write(o.id, 'PATCH', { id: o.id, keeperPieceId: piece.keeperPieceId })}
                      >
                        This went to {pieceWords(piece)}
                      </button>
                    ))}
                    {o.keeperPieceId && (
                      <button
                        type="button"
                        className="btn btn-outline"
                        disabled={busy === o.id}
                        onClick={() => void write(o.id, 'PATCH', { id: o.id, keeperPieceId: null })}
                      >
                        That was the wrong one
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </AdminSection>
    </AdminPage>
  );
};

export default StockCount;
