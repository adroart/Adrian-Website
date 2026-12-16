import React, { useCallback, useEffect, useState } from 'react';
import { AdminAlert, AdminSection } from './AdminPage';

/**
 * The shared staff list on /admin/people. Reads and writes
 * functions/api/admin/staff.js. People set in site settings are shown but
 * cannot be changed here. Removing asks for a second press on the same button.
 */

type Role = 'admin' | 'worker';
interface StaffRow { email: string; role: Role; addedAt: number }
interface StaffPayload { ok: boolean; fixed?: string[]; staff?: StaffRow[]; error?: string }

const ROLE_WORDS: Record<Role, string> = { admin: 'Admin', worker: 'Lights only' };
const ink = 'text-[color:var(--admin-ink)]';
const quiet = 'text-[color:var(--admin-ink-quiet)]';
const textSize = 'text-[length:var(--text-admin-table)]';
const fieldClass = `input ${textSize} ${ink}`;

const ERRORS: Record<string, string> = {
  invalid_email: 'That does not look like an email address.',
  invalid_role: 'Choose Admin or Lights only.',
  would_lock_yourself_out: 'That would take away your own admin access, so it was not done.',
  not_found: 'That person is not on the list.',
  rate_limited: 'Too many changes. Please wait a moment.',
};

const dateWords = (ms: number) => (Number.isFinite(ms)
  ? new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
  : '');

const StaffList: React.FC = () => {
  const [state, setState] = useState<'loading' | 'failed' | 'ready'>('loading');
  const [fixed, setFixed] = useState<string[]>([]);
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('worker');
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const apply = (body: StaffPayload) => {
    if (body.fixed) setFixed(body.fixed);
    if (body.staff) setStaff(body.staff);
  };

  useEffect(() => {
    let active = true;
    fetch('/api/admin/staff', { cache: 'no-store' })
      .then(async (response) => {
        const body = (await response.json()) as StaffPayload;
        if (!active) return;
        if (response.ok && body.ok) { apply(body); setState('ready'); } else setState('failed');
      })
      .catch(() => { if (active) setState('failed'); });
    return () => { active = false; };
  }, []);

  const send = useCallback(async (method: 'POST' | 'DELETE', payload: Record<string, string>) => {
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch('/api/admin/staff', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = (await response.json()) as StaffPayload;
      if (response.ok && body.ok) { apply(body); return true; }
      setMessage(ERRORS[body.error || ''] || 'That did not save. Please try again.');
    } catch {
      setMessage('That did not save. Please try again.');
    } finally {
      setBusy(false);
    }
    return false;
  }, []);

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    if (await send('POST', { email, role })) setEmail('');
  };

  const remove = async (target: string) => {
    if (confirming !== target) { setConfirming(target); return; }
    setConfirming(null);
    await send('DELETE', { email: target });
  };

  return (
    <AdminSection
      title="Staff"
      description="Admins can open this admin. Lights only people can work in Lightweaver Studio but not here."
    >
      {state === 'loading' && <p className={`font-body ${textSize} ${quiet}`} role="status">Loading.</p>}
      {state === 'failed' && <AdminAlert tone="error">The staff list could not be read right now.</AdminAlert>}
      {state === 'ready' && (
        <>
          <table className="w-full text-left" data-testid="admin-staff">
            <thead>
              <tr className={`font-label text-label uppercase tracking-[0.12em] ${quiet}`}>
                <th scope="col" className="py-2 pr-4 font-semibold">Email</th>
                <th scope="col" className="py-2 pr-4 font-semibold">Role</th>
                <th scope="col" className="py-2 pr-4 font-semibold">Added</th>
                <th scope="col" className="py-2"><span className="sr-only">Remove</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-wood-200">
              {fixed.map((address) => (
                <tr key={`fixed-${address}`} className={`font-body ${textSize} ${ink}`}>
                  <td className="py-2 pr-4 break-all">{address}</td>
                  <td className="py-2 pr-4">Admin</td>
                  <td className={`py-2 pr-4 ${quiet}`} colSpan={2}>Set in site settings</td>
                </tr>
              ))}
              {staff.map((row) => (
                <tr key={row.email} className={`font-body ${textSize} ${ink}`}>
                  <td className="py-2 pr-4 break-all">{row.email}</td>
                  <td className="py-2 pr-4">{ROLE_WORDS[row.role] ?? row.role}</td>
                  <td className="py-2 pr-4">{dateWords(row.addedAt)}</td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      className="underline text-[color:var(--admin-accent)]"
                      disabled={busy}
                      onClick={() => remove(row.email)}
                      onBlur={() => setConfirming((c) => (c === row.email ? null : c))}
                    >
                      {confirming === row.email ? 'Press again to remove' : 'Remove'}
                    </button>
                  </td>
                </tr>
              ))}
              {fixed.length === 0 && staff.length === 0 && (
                <tr><td className={`py-3 font-body ${textSize} ${quiet}`} colSpan={4}>No one is on the list yet.</td></tr>
              )}
            </tbody>
          </table>
          <form onSubmit={add} className="mt-4 flex flex-wrap items-end gap-3">
            <div>
              <label htmlFor="staff-email" className={`font-label text-label uppercase tracking-[0.12em] ${quiet} block mb-2`}>Email</label>
              <input id="staff-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={fieldClass} />
            </div>
            <div>
              <label htmlFor="staff-role" className={`font-label text-label uppercase tracking-[0.12em] ${quiet} block mb-2`}>Role</label>
              <select id="staff-role" value={role} onChange={(e) => setRole(e.target.value as Role)} className={fieldClass}>
                <option value="worker">Lights only</option>
                <option value="admin">Admin</option>
              </select>
            </div>
            <button type="submit" className="btn btn-outline" disabled={busy}>Add</button>
          </form>
          {message && <div className="mt-3"><AdminAlert tone="error" live>{message}</AdminAlert></div>}
        </>
      )}
    </AdminSection>
  );
};

export default StaffList;
