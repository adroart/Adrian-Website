import React, { useEffect, useState } from 'react';
import { AdminAlert, AdminSection } from './AdminPage';

/** Read-only list of stored inquiries on /admin/people. Reads functions/api/admin/inquiries.js. */

interface InquiryRow {
  id: string;
  createdAt: number;
  kind: string;
  name: string | null;
  email: string | null;
  pieceTitle: string | null;
  emailStatus: string | null;
}

const quiet = 'text-[color:var(--admin-ink-quiet)]';
const ink = 'text-[color:var(--admin-ink)]';
const textSize = 'text-[length:var(--text-admin-table)]';

const dateWords = (ms: number) => (Number.isFinite(ms)
  ? new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  : '');

const InquiriesList: React.FC = () => {
  const [state, setState] = useState<'loading' | 'failed' | 'ready'>('loading');
  const [rows, setRows] = useState<InquiryRow[]>([]);

  useEffect(() => {
    let active = true;
    fetch('/api/admin/inquiries', { cache: 'no-store' })
      .then(async (response) => {
        const body = await response.json();
        if (!active) return;
        if (response.ok && body.ok) { setRows(body.inquiries || []); setState('ready'); } else setState('failed');
      })
      .catch(() => { if (active) setState('failed'); });
    return () => { active = false; };
  }, []);

  return (
    <AdminSection title="Inquiries" description="Every purchase request and commission inquiry, newest first.">
      {state === 'loading' && <p className={`font-body ${textSize} ${quiet}`} role="status">Loading.</p>}
      {state === 'failed' && <AdminAlert tone="error">The inquiries could not be read right now.</AdminAlert>}
      {state === 'ready' && (
        <table className="w-full text-left" data-testid="admin-inquiries">
          <thead>
            <tr className={`font-label text-label uppercase tracking-[0.12em] ${quiet}`}>
              <th scope="col" className="py-2 pr-4 font-semibold">Name</th>
              <th scope="col" className="py-2 pr-4 font-semibold">Email</th>
              <th scope="col" className="py-2 pr-4 font-semibold">Piece</th>
              <th scope="col" className="py-2 pr-4 font-semibold">Date</th>
              <th scope="col" className="py-2 font-semibold">Email</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-wood-200">
            {rows.map((row) => (
              <tr key={row.id} className={`font-body ${textSize} ${ink}`}>
                <td className="py-2 pr-4">{row.name}</td>
                <td className="py-2 pr-4 break-all">{row.email}</td>
                <td className="py-2 pr-4">{row.pieceTitle || (row.kind === 'commission' ? 'Commission' : '')}</td>
                <td className="py-2 pr-4">{dateWords(row.createdAt)}</td>
                <td className="py-2">{row.emailStatus}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td className={`py-3 font-body ${textSize} ${quiet}`} colSpan={5}>Nothing here yet.</td></tr>
            )}
          </tbody>
        </table>
      )}
    </AdminSection>
  );
};

export default InquiriesList;
