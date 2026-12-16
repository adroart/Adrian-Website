import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

import { AdminAlert, AdminEmptyState, AdminPage, AdminPageHeader, AdminSection } from './AdminPage';

/**
 * The door, studio side (canon/why/totality.md 8.3, ticket G3). People who
 * live with one of Adrian's pieces and wrote through "Do you live with one of
 * these?". Nothing here is registered. He opens a reconnection from a request
 * (the existing Verified sales case, with their words as its private context)
 * or sets it aside. A photograph is not proof; his yes is.
 */
type DoorRequest = {
  requestId: string;
  artworkId: string;
  artworkTitle: string;
  name: string;
  email: string;
  cameWhen: string | null;
  cameWhere: string | null;
  story: string | null;
  hasPhoto: boolean;
  status: 'new' | 'opened' | 'set_aside';
  reconnectionCaseId: string | null;
  createdAt: string;
};

const buttonClass = 'btn btn-outline';
const STATUS_WORDS: Record<DoorRequest['status'], string> = { new: 'new', opened: 'reconnection opened', set_aside: 'set aside' };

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
  const [photo, setPhoto] = useState<{ id: string; url: string } | null>(null);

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
  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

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

  const showPhoto = async (requestId: string) => {
    try {
      const response = await fetch(`/api/admin/caretaker-door?photo=${encodeURIComponent(requestId)}`, { credentials: 'include' });
      if (!response.ok) throw new Error();
      setPhoto({ id: requestId, url: URL.createObjectURL(await response.blob()) });
    } catch {
      setError('The photograph could not be opened.');
    }
  };

  return (
    <AdminPage width="medium">
      <AdminPageHeader
        eyebrow="Collector registry"
        title="The door"
        description="People who live with one of your pieces and wrote to you. Nothing is registered until you open a reconnection and invite them."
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
                    {row.name} · {row.email} · {STATUS_WORDS[row.status]} · {new Date(row.createdAt).toLocaleDateString()}
                  </p>
                  {(row.cameWhen || row.cameWhere) && (
                    <p className="font-body text-sm text-wood-700 mt-1">{[row.cameWhen, row.cameWhere].filter(Boolean).join(' · ')}</p>
                  )}
                  {row.story && <p className="font-body text-sm text-wood-800 mt-2 whitespace-pre-wrap">{row.story}</p>}
                </div>
                {photo?.id === row.requestId && <img src={photo.url} alt={`Their photograph of ${row.artworkTitle}`} className="max-w-sm" />}
                <div className="flex flex-wrap gap-3">
                  {row.hasPhoto && photo?.id !== row.requestId && (
                    <button type="button" className={buttonClass} onClick={() => void showPhoto(row.requestId)}>See their photograph</button>
                  )}
                  {row.status !== 'opened' && (
                    <button type="button" className={buttonClass} disabled={busy === row.requestId}
                      onClick={() => void act(row.requestId, { action: 'open' })}>Open a reconnection</button>
                  )}
                  {row.status === 'new' && (
                    <button type="button" className={buttonClass} disabled={busy === row.requestId}
                      onClick={() => void act(row.requestId, { action: 'setAside', aside: true })}>Set aside</button>
                  )}
                  {row.status === 'set_aside' && (
                    <button type="button" className={buttonClass} disabled={busy === row.requestId}
                      onClick={() => void act(row.requestId, { action: 'setAside', aside: false })}>Bring it back</button>
                  )}
                  {row.status === 'opened' && (
                    <Link className={buttonClass} to="/admin/collector-sales">Go to the reconnection</Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </AdminSection>
    </AdminPage>
  );
};

export default CaretakerDoor;
