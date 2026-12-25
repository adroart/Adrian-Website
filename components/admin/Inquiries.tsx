import React, { useCallback, useEffect, useState } from 'react';

import { FULL_ARCHIVE } from '../../data/mockData';
import { AdminAlert, AdminEmptyState, AdminPage, AdminPageHeader, AdminSection } from './AdminPage';

/**
 * Inquiries, studio side (migration 058, backlog BP4). Every commission and
 * purchase request is kept as a private row before the studio email goes out,
 * so nothing is lost when an email fails. Adrian reads them here, marks one
 * replied or closed, and can erase what a person sent when they ask
 * (migration 060, system audit finding 9).
 */
type Status = 'new' | 'replied' | 'closed';

type Inquiry = {
  id: string;
  door: 'original' | 'spaces' | 'personal' | 'viewing' | 'inquire';
  workId: string | null;
  size: string | null;
  answers: Record<string, string | string[]>;
  held: string[];
  name: string;
  email: string;
  status: Status;
  availabilityAtSubmit: string | null;
  emailed: boolean;
  createdAt: number;
};

/** What an erased inquiry carries in place of an email (functions/api/_lib/personalDataErasure.js). */
const ERASED_EMAIL = 'erased@erased.invalid';

const STATUS_WORDS: Record<Status, string> = { new: 'New', replied: 'Replied', closed: 'Closed' };

const DOOR_WORDS: Record<Inquiry['door'], string> = {
  original: 'An original',
  spaces: 'An installation',
  personal: 'A personal artwork',
  viewing: 'A private viewing',
  inquire: 'A general inquiry',
};

const ANSWER_WORDS: Record<string, string> = {
  vision: 'Their vision',
  commissionType: 'Kind of commission',
  budget: 'Budget',
  timeline: 'Timing',
  location: 'Where',
  referral: 'How they found you',
  purchaseAddOns: 'Extras',
};

const titles = new Map(FULL_ARCHIVE.map((art) => [art.id, art.title]));

async function call(url: string, init?: RequestInit) {
  const response = await fetch(url, { credentials: 'include', ...init });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data?.ok === false) throw new Error(typeof data?.error === 'string' ? data.error : `http_${response.status}`);
  return data;
}

const Inquiries: React.FC = () => {
  const [rows, setRows] = useState<Inquiry[]>([]);
  const [filter, setFilter] = useState<Status | 'all'>('new');
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [erasing, setErasing] = useState<{ id: string; reason: string } | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await call(`/api/admin/inquiries${filter === 'all' ? '' : `?status=${filter}`}`);
      setRows(data.inquiries ?? []);
      setError('');
    } catch (caught) {
      setRows([]);
      setError(caught instanceof Error && caught.message === 'inquiries_unavailable'
        ? 'Inquiries are not kept in this database yet.'
        : 'The inquiries could not be read.');
    } finally {
      setLoaded(true);
    }
  }, [filter]);

  useEffect(() => { void load(); }, [load]);

  const mark = async (id: string, status: Status) => {
    setBusy(id);
    setError('');
    try {
      await call('/api/admin/inquiries', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, status }) });
      await load();
    } catch {
      setError('That did not save. Nothing was changed.');
    } finally {
      setBusy('');
    }
  };

  const erase = async () => {
    if (!erasing || !erasing.reason.trim()) return;
    setBusy(erasing.id);
    setError('');
    try {
      await call('/api/admin/erasures', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'inquiry', id: erasing.id, reason: erasing.reason.trim() }),
      });
      setErasing(null);
      await load();
    } catch (caught) {
      const code = caught instanceof Error ? caught.message : '';
      setError(code === 'erase_not_ready'
        ? 'Erasing is not switched on for this database yet.'
        : code === 'registry_locked'
          ? 'Unlock the registry first, then erase.'
          : 'That did not go through. Try again.');
    } finally {
      setBusy('');
    }
  };

  const field = 'border border-wood-300 bg-transparent px-3 py-2 font-body text-sm text-wood-900';

  return (
    <AdminPage width="medium">
      <AdminPageHeader
        eyebrow="Sales"
        title="Inquiries"
        description="Everyone who wrote to you through the site, newest first. Each one is kept here even when the email to you did not send."
      />
      {error && <AdminAlert tone="error" live>{error}</AdminAlert>}
      <AdminSection title="Requests">
        <div className="flex flex-wrap gap-2 mb-4">
          {(['new', 'replied', 'closed', 'all'] as const).map((value) => (
            <button
              key={value}
              type="button"
              className={filter === value ? 'btn btn-primary' : 'btn btn-outline'}
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {value === 'all' ? 'All' : STATUS_WORDS[value]}
            </button>
          ))}
        </div>
        {loaded && rows.length === 0 ? (
          <AdminEmptyState title="Nothing here" description="Requests from the site appear here as they arrive." />
        ) : (
          <div className="divide-y divide-wood-200 border-y border-wood-200">
            {rows.map((row) => {
              const erased = row.email === ERASED_EMAIL;
              return (
                <article key={row.id} className="py-5 flex flex-col gap-3">
                  <div>
                    <p className="font-serif text-xl text-wood-900">
                      {row.workId ? titles.get(row.workId) ?? row.workId : DOOR_WORDS[row.door]}
                    </p>
                    <p className="font-body text-sm text-wood-700 mt-1">
                      {DOOR_WORDS[row.door]}
                      {row.workId ? ` · ${row.workId}` : ''}
                      {row.size ? ` · ${row.size}` : ''}
                      {row.availabilityAtSubmit ? ` · ${row.availabilityAtSubmit} when they wrote` : ''}
                    </p>
                    <p className="font-body text-sm text-wood-700 mt-1">
                      {erased ? 'Erased' : <>{row.name} · <a className="underline" href={`mailto:${row.email}`}>{row.email}</a></>}
                      {' · '}{STATUS_WORDS[row.status]} · {new Date(row.createdAt * 1000).toLocaleDateString()}
                      {!row.emailed && !erased ? ' · the email to you did not send' : ''}
                    </p>
                  </div>
                  {Object.entries(row.answers).map(([key, value]) => (
                    <p key={key} className="font-body text-sm text-wood-800 whitespace-pre-wrap">
                      <span className="font-label text-xs uppercase tracking-wide text-wood-700">{ANSWER_WORDS[key] ?? key}</span>
                      <br />
                      {Array.isArray(value) ? value.join(' · ') : value}
                    </p>
                  ))}
                  {row.held.length > 0 && (
                    <p className="font-body text-sm text-wood-700">
                      Works they were holding: {row.held.map((id) => titles.get(id) ?? id).join(' · ')}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {!erased && <a className="btn btn-primary" href={`mailto:${row.email}`}>Write to them</a>}
                    {(['new', 'replied', 'closed'] as const).filter((s) => s !== row.status).map((s) => (
                      <button key={s} type="button" className="btn btn-outline" disabled={busy === row.id} onClick={() => void mark(row.id, s)}>
                        Mark {STATUS_WORDS[s].toLowerCase()}
                      </button>
                    ))}
                    {!erased && erasing?.id !== row.id && (
                      <button type="button" className="btn btn-outline" onClick={() => setErasing({ id: row.id, reason: '' })}>
                        Erase what they sent
                      </button>
                    )}
                  </div>
                  {erasing?.id === row.id && (
                    <div className="flex flex-col gap-2 max-w-lg">
                      <p className="font-body text-sm text-wood-800">
                        This removes their name, email and words for good. The request stays in the list as erased. Use it when they ask you to.
                      </p>
                      <label className="flex flex-col gap-1 font-label text-xs uppercase tracking-wide text-wood-700">
                        Why (kept privately)
                        <input className={field} value={erasing.reason} maxLength={500} onChange={(e) => setErasing({ id: row.id, reason: e.target.value })} />
                      </label>
                      <div className="flex gap-2">
                        <button type="button" className="btn btn-primary" disabled={busy === row.id || !erasing.reason.trim()} onClick={() => void erase()}>
                          Erase for good
                        </button>
                        <button type="button" className="btn btn-outline" onClick={() => setErasing(null)}>Not now</button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </AdminSection>
    </AdminPage>
  );
};

export default Inquiries;
