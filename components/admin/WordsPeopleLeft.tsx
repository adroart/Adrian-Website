import React, { useCallback, useEffect, useState } from 'react';

import { FULL_ARCHIVE } from '../../data/mockData';
import { SignInAgainToUnlock } from '../registry/SignInAgainToUnlock';
import { AdminAlert, AdminEmptyState, AdminPage, AdminPageHeader, AdminSection } from './AdminPage';

/**
 * Words people left, studio side. Words stay for good (canon/rulings.md G17);
 * the one exception is the moderator taking down lewd or abusive ones (G18).
 * Two kinds, each through the endpoint that already keeps its record:
 *   - at the fire: /api/admin/wall
 *   - dreams and garden answers: /api/admin/shine-removals, which also asks
 *     for the registry to be unlocked
 * Neither edits or deletes what was written. It stops showing.
 */
type FirePost = {
  id: string;
  artworkId: string;
  body: string;
  createdAt: string;
  removedAt: string | null;
  removedBy: string | null;
  removedReason: string | null;
  flags: number;
  writer: { name: string };
};

type ShiningWords = {
  id: string;
  keeperPieceId: string;
  artworkId: string;
  publicCode: string | null;
  question: string | null;
  body: string;
  shoneAt: string;
};

/** Written on later under words they had left (G78). It comes down on its own; the first words stay. */
type Added = {
  id: string;
  artworkId: string | null;
  firstWords: string;
  body: string;
  createdAt: string;
  removedAt: string | null;
  removedBy: string | null;
  removedReason: string | null;
};

type Taking = { id: string; reason: string };

const titles = new Map(FULL_ARCHIVE.map((art) => [art.id, art.title]));

const REMOVED_BY: Record<string, string> = {
  studio: 'Taken down by the studio',
  caretaker: 'Taken down by the keeper',
  writer: 'Taken down by the writer',
};

async function call(url: string, init?: RequestInit) {
  const response = await fetch(url, { credentials: 'include', ...init });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data?.ok === false) throw new Error(typeof data?.error === 'string' ? data.error : `http_${response.status}`);
  return data;
}

const post = (url: string, body: unknown) => call(url, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

const day = (value: string) => new Date(value).toLocaleDateString();

const TakeDown: React.FC<{
  taking: Taking;
  busy: boolean;
  onChange: (next: Taking | null) => void;
  onConfirm: () => void;
}> = ({ taking, busy, onChange, onConfirm }) => (
  <div className="flex flex-col gap-2 max-w-lg">
    <p className="font-body text-sm text-wood-800">
      These words stop showing to everyone. They cannot be put back from here.
    </p>
    <label className="flex flex-col gap-1 font-label text-xs uppercase tracking-wide text-wood-700">
      Why (kept privately)
      <input
        className="border border-wood-300 bg-transparent px-3 py-2 font-body text-sm text-wood-900"
        value={taking.reason}
        maxLength={500}
        onChange={(event) => onChange({ id: taking.id, reason: event.target.value })}
      />
    </label>
    <div className="flex gap-2">
      <button type="button" className="btn btn-primary" disabled={busy || !taking.reason.trim()} onClick={onConfirm}>
        Take down for good
      </button>
      <button type="button" className="btn btn-outline" disabled={busy} onClick={() => onChange(null)}>Not now</button>
    </div>
  </div>
);

const WordsPeopleLeft: React.FC = () => {
  const [posts, setPosts] = useState<FirePost[] | null>(null);
  const [added, setAdded] = useState<Added[]>([]);
  const [words, setWords] = useState<ShiningWords[] | null>(null);
  const [more, setMore] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [fireError, setFireError] = useState('');
  const [wordsError, setWordsError] = useState('');
  const [taking, setTaking] = useState<Taking | null>(null);
  const [busy, setBusy] = useState(false);

  const loadFire = useCallback(async () => {
    try {
      const data = await call('/api/admin/wall');
      setPosts(data.posts ?? []);
      setAdded(data.added ?? []);
      setFireError('');
    } catch (caught) {
      setFireError(caught instanceof Error && caught.message === 'wall_unavailable'
        ? 'Words at the fire are not kept in this database yet.'
        : 'The words at the fire could not be read.');
    }
  }, []);

  const loadWords = useCallback(async () => {
    try {
      const data = await call('/api/admin/shine-removals?list=shining');
      setWords(data.words ?? []);
      setMore(data.more === true);
      setWordsError('');
    } catch {
      setWordsError('The dreams and garden answers could not be read.');
    }
  }, []);

  useEffect(() => {
    void loadFire();
    void loadWords();
    call('/api/admin/registry-unlock')
      .then((data) => setUnlocked(data.unlocked === true))
      .catch(() => setUnlocked(false));
  }, [loadFire, loadWords]);

  const changeFire = async (body: Record<string, string>) => {
    setBusy(true);
    try {
      await post('/api/admin/wall', body);
      setTaking(null);
      await loadFire();
    } catch {
      setFireError('That did not save. Nothing was changed.');
    } finally {
      setBusy(false);
    }
  };

  const takeDownWords = async (row: ShiningWords) => {
    if (!taking) return;
    setBusy(true);
    try {
      await post('/api/admin/shine-removals', {
        contentId: row.id,
        keeperPieceId: row.keeperPieceId,
        reason: taking.reason.trim(),
        // One removal per words, so a second press replays instead of repeating.
        idempotencyKey: `studio-words-${row.id}`,
      });
      setTaking(null);
      await loadWords();
    } catch (caught) {
      const code = caught instanceof Error ? caught.message : '';
      if (code === 'registry_locked') setUnlocked(false);
      setWordsError(code === 'registry_locked'
        ? 'Sign in again first, then take them down. Nothing was changed.'
        : 'That did not go through. Refresh to see what is showing now.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminPage width="medium">
      <AdminPageHeader
        eyebrow="Artwork"
        title="Words people left"
        description="Everything people wrote that others can read. Take down anything lewd or abusive."
      />

      <AdminSection title="At the fire" description="The ones people marked come first.">
        {fireError && <AdminAlert tone="error" live>{fireError}</AdminAlert>}
        {posts?.length === 0 && <AdminEmptyState title="Nothing here" description="Words left at a piece's fire appear here." />}
        <div className="divide-y divide-wood-200">
          {posts?.map((row) => (
            <article key={row.id} className="py-5 flex flex-col gap-3" data-words={row.id}>
              <p className="font-body text-base text-wood-900 whitespace-pre-wrap break-words">{row.body}</p>
              <p className="font-body text-sm text-wood-700">
                {row.writer.name} · {titles.get(row.artworkId) ?? row.artworkId} · {day(row.createdAt)}
                {row.flags > 0 ? ` · marked by ${row.flags}` : ''}
              </p>
              {row.removedAt ? (
                <p className="font-body text-sm text-wood-700">
                  {REMOVED_BY[row.removedBy ?? ''] ?? 'Taken down'}
                  {row.removedReason ? ` · ${row.removedReason}` : ''}
                </p>
              ) : taking?.id === row.id ? (
                <TakeDown
                  taking={taking}
                  busy={busy}
                  onChange={setTaking}
                  onConfirm={() => void changeFire({ action: 'remove', postId: row.id, reason: taking.reason.trim() })}
                />
              ) : (
                <div><button type="button" className="btn btn-outline" disabled={busy} onClick={() => setTaking({ id: row.id, reason: '' })}>Take down</button></div>
              )}
              {row.removedBy === 'caretaker' && (
                <div><button type="button" className="btn btn-outline" disabled={busy} onClick={() => void changeFire({ action: 'restore', postId: row.id })}>Put back</button></div>
              )}
            </article>
          ))}
        </div>
      </AdminSection>

      {added.length > 0 && (
        <AdminSection title="Added later" description="What people added to words they had left. Newest first.">
          <div className="divide-y divide-wood-200">
            {added.map((row) => (
              <article key={row.id} className="py-5 flex flex-col gap-3" data-words={row.id}>
                <p className="font-body text-sm text-wood-700 whitespace-pre-wrap break-words line-clamp-2">{row.firstWords}</p>
                <p className="font-body text-base text-wood-900 whitespace-pre-wrap break-words">{row.body}</p>
                <p className="font-body text-sm text-wood-700">
                  {titles.get(row.artworkId ?? '') ?? row.artworkId} · {day(row.createdAt)}
                </p>
                {row.removedAt ? (
                  <p className="font-body text-sm text-wood-700">
                    {REMOVED_BY[row.removedBy ?? ''] ?? 'Taken down'}
                    {row.removedReason ? ` · ${row.removedReason}` : ''}
                  </p>
                ) : taking?.id === row.id ? (
                  <TakeDown
                    taking={taking}
                    busy={busy}
                    onChange={setTaking}
                    onConfirm={() => void changeFire({ action: 'remove', postId: row.id, reason: taking.reason.trim() })}
                  />
                ) : (
                  <div><button type="button" className="btn btn-outline" disabled={busy} onClick={() => setTaking({ id: row.id, reason: '' })}>Take down</button></div>
                )}
                {row.removedBy === 'caretaker' && (
                  <div><button type="button" className="btn btn-outline" disabled={busy} onClick={() => void changeFire({ action: 'restore', postId: row.id })}>Put back</button></div>
                )}
              </article>
            ))}
          </div>
        </AdminSection>
      )}

      <AdminSection title="Dreams and garden answers" description="Newest first.">
        {wordsError && <AdminAlert tone="error" live>{wordsError}</AdminAlert>}
        {!unlocked && (words?.length ?? 0) > 0 && (
          <div className="mb-4">
            <p className="font-body text-sm text-wood-800 mb-3">Sign in again before you take one of these down.</p>
            <SignInAgainToUnlock />
          </div>
        )}
        {words?.length === 0 && <AdminEmptyState title="Nothing here" description="Dreams and answers that shine appear here." />}
        <div className="divide-y divide-wood-200">
          {words?.map((row) => (
            <article key={row.id} className="py-5 flex flex-col gap-3" data-words={row.id}>
              {row.question && <p className="font-body text-sm text-wood-700">{row.question}</p>}
              <p className="font-body text-base text-wood-900 whitespace-pre-wrap break-words">{row.body}</p>
              <p className="font-body text-sm text-wood-700">
                {titles.get(row.artworkId) ?? row.artworkId}{row.publicCode ? ` · ${row.publicCode}` : ''} · {day(row.shoneAt)}
              </p>
              {unlocked && (taking?.id === row.id ? (
                <TakeDown taking={taking} busy={busy} onChange={setTaking} onConfirm={() => void takeDownWords(row)} />
              ) : (
                <div><button type="button" className="btn btn-outline" disabled={busy} onClick={() => setTaking({ id: row.id, reason: '' })}>Take down</button></div>
              ))}
            </article>
          ))}
        </div>
        {more && <p className="font-body text-sm text-wood-700 mt-4">Only the newest 500 are shown.</p>}
      </AdminSection>
    </AdminPage>
  );
};

export default WordsPeopleLeft;
