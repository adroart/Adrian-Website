import React, { useEffect, useState } from 'react';

export type Kind = { legacy: boolean; commissioned: boolean; claimed: boolean; checked: boolean };

export async function askPieceKind(url: string, init?: RequestInit): Promise<Kind> {
  const response = await fetch(url, { credentials: 'include', cache: 'no-store', ...init });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data?.ok !== true) throw new Error(String(data?.error ?? response.status));
  return data as Kind;
}

const WHY: Record<string, string> = {
  not_ready: 'The database update for this (074) is not applied here yet.',
  registry_locked: 'Unlock the registry to see or change this.',
  already_claimed: 'Someone has claimed it already, so its number stays on the side it is on.',
};

/** On the globe: a piece from before the grid counts below zero; one made for one person has a light of its own. */
const PieceKind: React.FC<{ keeperPieceId: string }> = ({ keeperPieceId }) => {
  const [kind, setKind] = useState<Kind | null>(null);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const say = (error: unknown) => setProblem(WHY[error instanceof Error ? error.message : ''] ?? 'This could not be read right now.');

  useEffect(() => {
    let current = true;
    setKind(null);
    setProblem('');
    askPieceKind(`/api/admin/piece-kind?keeperPieceId=${encodeURIComponent(keeperPieceId)}`)
      .then((found) => { if (current) setKind(found); })
      .catch((error) => { if (current) say(error); });
    return () => { current = false; };
  }, [keeperPieceId]);

  const save = async (change: { commissioned: boolean } | { legacy: true }) => {
    setBusy(true);
    setProblem('');
    try {
      setKind(await askPieceKind('/api/admin/piece-kind', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ keeperPieceId, ...change }),
      }));
    } catch (error) {
      say(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="studio-record-section" aria-labelledby="piece-kind-heading">
      <h2 id="piece-kind-heading">On the globe</h2>
      <div className="studio-record-summary">
        {kind && (
          <>
            <label className="flex items-center gap-3 py-1">
              <input type="checkbox" checked={kind.commissioned} disabled={busy} onChange={(e) => void save({ commissioned: e.target.checked })} />
              Commission: made for one person, with them
            </label>
            <label className="flex items-center gap-3 py-1">
              <input type="checkbox" checked={kind.legacy} disabled={busy || kind.legacy || kind.claimed} onChange={() => void save({ legacy: true })} />
              Legacy: sold before the grid. Cannot be undone.
            </label>
          </>
        )}
        {problem && <p className="studio-record-note" role="status">{problem}</p>}
      </div>
    </section>
  );
};

export default PieceKind;
