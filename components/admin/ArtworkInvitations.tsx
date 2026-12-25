import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FindByName, type FindOption } from './FindByName';
import { InvitationSecret } from './InvitationSecret';
import { IdentityCheckLine } from './IdentityCheckNote';
import { askPieceKind, type Kind } from './PieceKind';
import { AdminAlert, AdminEmptyState, AdminPage, AdminPageHeader, AdminSection } from './AdminPage';
import { jsonRequest, titleFor } from '../../utils/adminPieces';
import {
  beginInvitationCreateAttempt,
  clearInvitationSecret,
  createInvitation,
  LETTER_STAGE_WORDS,
  listInvitations,
  revokeInvitation,
  type AdminInvitation,
  type InvitationCreateAttempt,
  type InvitationCreateResult,
} from '../../utils/artworkInvitations';

const inputClass = 'input placeholder:text-wood-400';
const labelClass = 'font-label text-label uppercase tracking-[0.12em] text-wood-600 font-semibold block mb-2';
// Buttons come from src/master.css. Do not rebuild them from utilities.
const buttonClass = 'btn btn-outline';

const REFUSED: Record<string, string> = {
  legacy_not_kept: 'The legacy mark could not be kept, so no invitation was made.',
  open_invitation_exists: 'This piece already has an open invitation. Revoke it below first.',
  piece_already_held: 'Someone has claimed this piece already.',
  piece_not_found: 'No registered piece has this ID.',
  registry_locked: 'Unlock the registry first.',
};

export function reconcileInvitationAttemptForKeeper(
  current: InvitationCreateAttempt | null,
  linkedKeeperPieceId: string,
): InvitationCreateAttempt | null {
  return current?.request.keeperPieceId === linkedKeeperPieceId ? current : null;
}

export function findAvailableInvitationForKeeper(
  invitations: AdminInvitation[],
  linkedKeeperPieceId: string,
): AdminInvitation | null {
  if (!linkedKeeperPieceId) return null;
  return invitations.find((invitation) => (
    invitation.keeperPieceId === linkedKeeperPieceId && invitation.status === 'available'
  )) ?? null;
}

type RegisteredPiece = { id: string; pieceId: string; editionNumber: number; publicCode: string | null; keeperBound: boolean };

export function invitablePieces(rows: RegisteredPiece[]): FindOption[] {
  return rows
    .filter((row) => !row.keeperBound)
    .map((row) => ({
      value: row.id,
      title: titleFor(row.pieceId),
      note: [row.pieceId, row.editionNumber > 0 ? `number ${row.editionNumber}` : '', row.publicCode].filter(Boolean).join(' · '),
    }))
    .sort((a, b) => a.title.localeCompare(b.title));
}

export const ArtworkInvitations: React.FC = () => {
  const [searchParams] = useSearchParams();
  const queryKeeperPieceIds = searchParams.getAll('keeperPieceId');
  const linkedKeeperPieceId = queryKeeperPieceIds.length === 1 ? queryKeeperPieceIds[0] : '';
  const [keeperPieceId, setKeeperPieceId] = useState(linkedKeeperPieceId);
  const [email, setEmail] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  /* the studio letter: on by default, since a letter with its link is how a past caretaker arrives */
  const [sendLetter, setSendLetter] = useState(true);
  /* had they the piece before the grid? No default: once it is claimed, the answer can never change */
  const [legacy, setLegacy] = useState<boolean | null>(null);
  const [kind, setKind] = useState<Kind | null>(null);
  const [attempt, setAttempt] = useState<InvitationCreateAttempt | null>(null);
  const [created, setCreated] = useState<InvitationCreateResult | null>(null);
  const [rows, setRows] = useState<AdminInvitation[]>([]);
  const [pieces, setPieces] = useState<FindOption[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const invitationRows = useRef(new Map<string, HTMLElement>());
  const linkedInvitation = findAvailableInvitationForKeeper(rows, linkedKeeperPieceId);

  useEffect(() => {
    setKeeperPieceId(linkedKeeperPieceId);
    setAttempt((current) => reconcileInvitationAttemptForKeeper(current, linkedKeeperPieceId));
  }, [linkedKeeperPieceId]);

  useEffect(() => {
    const id = keeperPieceId.trim();
    let current = true;
    setKind(null);
    setLegacy(null);
    if (!id) return undefined;
    const wait = window.setTimeout(() => {
      askPieceKind(`/api/admin/piece-kind?keeperPieceId=${encodeURIComponent(id)}`)
        .then((found) => { if (current) { setKind(found); if (found.legacy) setLegacy(true); } })
        .catch(() => { /* half-typed, or not readable here: making the invitation still answers for itself */ });
    }, 300);
    return () => { current = false; window.clearTimeout(wait); };
  }, [keeperPieceId]);

  const load = useCallback(async () => {
    try {
      setRows(await listInvitations());
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not load invitations.');
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  /* the registered pieces nobody keeps yet, to choose from by name; without the
     list, the reference can still be typed */
  useEffect(() => {
    let current = true;
    jsonRequest('/api/admin/pieces')
      .then((data) => { if (current) setPieces(invitablePieces(data.pieces ?? [])); })
      .catch(() => { /* typing the reference still works */ });
    return () => { current = false; };
  }, []);

  useEffect(() => {
    if (!linkedInvitation) return;
    const frame = requestAnimationFrame(() => {
      invitationRows.current.get(linkedInvitation.invitationId)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [linkedInvitation?.invitationId]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (legacy === null) throw new Error('Choose whether they had the piece before the grid.');
      const expiry = new Date(expiresAt);
      if (Number.isNaN(expiry.getTime())) throw new Error('Choose a valid expiry time.');
      const frozen = beginInvitationCreateAttempt(attempt, {
        keeperPieceId,
        intendedRecipientEmail: email,
        expiresAt: expiry.toISOString(),
      });
      setAttempt(frozen);
      setCreated(await createInvitation(frozen.request, { sendLetter, legacy }));
      setAttempt(null);
      setKeeperPieceId('');
      setEmail('');
      setExpiresAt('');
      await load();
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : '';
      setError(REFUSED[message] ?? (message || 'Could not create the invitation.'));
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (invitationId: string) => {
    setBusy(true);
    setError('');
    try {
      await revokeInvitation(invitationId);
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not revoke the invitation.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AdminPage width="medium">
      <AdminPageHeader
        eyebrow="Collector registry"
        title="Artwork invitations"
        description="Create one private, single-use invitation for the intended collector."
      />

      {error && <AdminAlert tone="error" live>{error}</AdminAlert>}
      {created?.letter && (
        <AdminAlert tone={created.letter.deliveryStatus === 'sent' ? 'success' : 'warning'} live>
          {created.letter.deliveryStatus === 'sent'
            ? 'The letter is on its way with the personal link.'
            : created.letter.deliveryStatus === 'not_configured'
              ? 'The letter could not go out: email is not set up here. Copy the link below and send it yourself.'
              : 'The letter did not go out. Copy the link below and send it yourself.'}
        </AdminAlert>
      )}
      {created?.token && (
        <InvitationSecret
          token={created.token}
          publicCode={created.publicCode}
        >
          <button
            type="button"
            onClick={() => setCreated(clearInvitationSecret(created))}
            className={`${buttonClass} mt-4`}
          >
            Dismiss token
          </button>
        </InvitationSecret>
      )}

      <AdminSection title="Invite a collector" description="Choose the registered piece and the collector's verified email address.">
        <form onSubmit={submit} className="grid gap-5 md:grid-cols-2">
          <div>
            <label htmlFor="invitation-piece" className={labelClass}>Registered piece</label>
            <FindByName id="invitation-piece" className={inputClass} options={pieces} value={keeperPieceId} onChange={(id) => { setKeeperPieceId(id); setAttempt(null); }} placeholder="Its name" />
          </div>
          <div>
            <label htmlFor="invitation-email" className={labelClass}>Recipient email</label>
            <input id="invitation-email" type="email" value={email} onChange={(event) => { setEmail(event.target.value); setAttempt(null); }} required className={inputClass} />
          </div>
          <div>
            <label htmlFor="invitation-expiry" className={labelClass}>Expires</label>
            <input id="invitation-expiry" type="datetime-local" value={expiresAt} onChange={(event) => { setExpiresAt(event.target.value); setAttempt(null); }} required className={inputClass} />
          </div>
          <div className="md:col-span-2">
            <label className="flex items-center gap-3 font-sans text-sm text-wood-700">
              <input type="checkbox" checked={sendLetter} onChange={(event) => setSendLetter(event.target.checked)} />
              Send the letter with the personal link to this email
            </label>
          </div>
          <fieldset className="md:col-span-2" disabled={kind?.legacy}>
            <legend className={labelClass}>Did they have this piece before the grid?</legend>
            <div className="flex flex-col gap-3 font-body text-sm text-wood-700">
              <label className="flex items-center gap-3">
                <input type="radio" name="invitation-legacy" required checked={legacy === true} onChange={() => setLegacy(true)} />
                Yes, mark it legacy. Cannot be undone.
              </label>
              <label className="flex items-center gap-3">
                <input type="radio" name="invitation-legacy" required checked={legacy === false} onChange={() => setLegacy(false)} />
                No, it is a new piece
              </label>
            </div>
          </fieldset>
          {kind && !kind.checked && (
            <IdentityCheckLine keeperPieceId={keeperPieceId.trim()} className="md:col-span-2" />
          )}
          <div className="flex items-end">
            <button type="submit" disabled={busy || Boolean(kind && !kind.checked)} className={buttonClass}>
              {busy ? 'Creating' : sendLetter ? 'Create and send the letter' : 'Create invitation'}
            </button>
          </div>
        </form>
      </AdminSection>

      <AdminSection title="Invitation history">
        {rows.length === 0 ? (
          <AdminEmptyState title="No invitations yet" description="Created invitations will appear here without their private token." />
        ) : (
          <div className="divide-y divide-wood-200 border-y border-wood-200">
            {rows.map((row) => (
              <article
                key={row.invitationId}
                ref={(element) => {
                  if (element) invitationRows.current.set(row.invitationId, element);
                  else invitationRows.current.delete(row.invitationId);
                }}
                tabIndex={linkedInvitation?.invitationId === row.invitationId ? -1 : undefined}
                aria-current={linkedInvitation?.invitationId === row.invitationId ? 'true' : undefined}
                className={`py-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4 outline-none ${
                  linkedInvitation?.invitationId === row.invitationId
                    ? 'border-l-2 border-bronze-500 pl-4 bg-bronze-50/40'
                    : ''
                }`}
              >
                <div>
                  <p className="font-serif text-xl text-wood-900">{row.artwork.title}</p>
                  <p className="font-sans text-sm text-wood-600 mt-1">
                    {row.intendedRecipientEmail} · {row.status} · expires {new Date(row.expiresAt).toLocaleDateString()}
                    {row.letterStage && row.letterStage !== 'no_letter' && <> · {LETTER_STAGE_WORDS[row.letterStage]}</>}
                  </p>
                  {linkedInvitation?.invitationId === row.invitationId && (
                    <p className="font-label text-label uppercase tracking-[0.12em] text-bronze-700 mt-2">
                      Selected for this registered piece
                    </p>
                  )}
                </div>
                {row.status === 'available' && (
                  <button type="button" disabled={busy} onClick={() => void revoke(row.invitationId)} className={buttonClass}>
                    Revoke
                  </button>
                )}
              </article>
            ))}
          </div>
        )}
      </AdminSection>
    </AdminPage>
  );
};

export default ArtworkInvitations;
