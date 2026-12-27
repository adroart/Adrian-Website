/** The private first-bind letter. Proof exists only while this screen is mounted. */
import React, { useEffect, useRef, useState } from 'react';
import type { PublicPlateIdentity } from '../../utils/publicRegistry';
import { inspectFirstBindInvitation, redeemFirstBindInvitation } from './api';
import type { FirstBindInvitationInspection } from './api';
import { locked, placeholder } from './copy';
import { releaseInvitation, rememberAccept, takeAccept } from './invitationLink';
import { LAUNCH_FLAGS } from '../../launchFlags';
import { clearInvitationToken, readInvitationToken } from '../../utils/invitationLink';
import { C, F, small } from './tokens';
import { Brass, Eyebrow, Ground, TLink } from './ui';

const LETTER = {
  eyebrow: locked('AN INVITATION FROM ADRIAN'),
  body: locked('You have held this piece since before its record began. This invitation brings it onto the registry, with its history yours to complete.'),
  accept: locked('Accept the invitation'),
  decline: locked('This is not my piece'),
  answered: locked('This invitation has already been answered. If that was not you, contact Adrian.'),
};
/* A piece just bought: the approved line speaks to someone who has long held theirs.
   Its second sentence is kept; the first waits for Adrian's words. */
const NEW_BUYER = placeholder('This piece is yours. This invitation brings it onto the registry, with its history yours to complete.');
const READ = placeholder('Read invitation');
const UNAVAILABLE = placeholder('The invitation could not be opened right now. Please try again.');
const DIFFERENT_PIECE = placeholder('This invitation is for another piece.');
const WRONG_ACCOUNT = placeholder('Sign in with the verified email address this invitation was sent to.');
const ALREADY_HELD = placeholder('This piece already has a keeper. Contact Adrian if this seems wrong.');
const INVALID = placeholder('This invitation could not be found. Check it and try again.');
/* the door for anyone without an invitation (canon/why/totality.md 8.3, G3); version 2 only */
const NO_INVITATION = placeholder('No invitation? Tell Adrian about your piece.');

type Props = {
  identity: PublicPlateIdentity;
  onBack: () => void;
  onRedeemed: () => Promise<void>;
  /** the secret from the studio letter's personal link (invitationLink.ts): the letter opens at once */
  initialToken?: string | null;
  /** false while a personal link is open signed out: the letter reads first, accepting asks to sign in */
  signedIn?: boolean;
  onNeedSignIn?: () => void;
};

type Proof = { token: string; inspection: FirstBindInvitationInspection };

function matchesPiece(inspection: FirstBindInvitationInspection, identity: PublicPlateIdentity): boolean {
  return inspection?.artwork?.artworkId === identity.artworkId
    && inspection.artwork.publicCode === identity.publicCode;
}

/** The refusals after which the kept token can never work again. */
function settledRefusal(error: string): boolean {
  return ['invitation_used', 'invitation_expired', 'invitation_revoked',
    'invitation_not_found', 'invalid_invitation_proof'].includes(error);
}

function refusal(error: string): string {
  if (['invitation_used', 'invitation_expired', 'invitation_revoked'].includes(error)) return LETTER.answered;
  if (error === 'invitation_recipient_mismatch' || error === 'verified_email_required') return WRONG_ACCOUNT;
  if (error === 'piece_already_held') return ALREADY_HELD;
  if (error === 'invitation_not_found' || error === 'invalid_invitation_proof') return INVALID;
  return UNAVAILABLE;
}

export const InvitationPage: React.FC<Props> = ({
  identity, onBack, onRedeemed, initialToken = null, signedIn = true, onNeedSignIn,
}) => {
  const [token, setToken] = useState(initialToken ?? '');
  const [proof, setProof] = useState<Proof | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [completed, setCompleted] = useState(false);
  const attempt = useRef(0);
  const inFlight = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      attempt.current += 1;
      inFlight.current = false;
    };
  }, []);

  const leave = () => {
    clearInvitationToken(identity.publicCode);
    releaseInvitation();
    attempt.current += 1;
    inFlight.current = false;
    setToken('');
    setProof(null);
    setMessage(null);
    onBack();
  };

  const runInspect = async (submitted: string) => {
    if (!submitted || inFlight.current) return;
    const current = ++attempt.current;
    inFlight.current = true;
    setBusy(true);
    setProof(null);
    setMessage(null);
    try {
      const result = await inspectFirstBindInvitation(submitted);
      if (!alive.current || attempt.current !== current) return;
      if (result.ok === false) {
        if (settledRefusal(result.error)) clearInvitationToken(identity.publicCode);
        setMessage(refusal(result.error));
      } else if (!matchesPiece(result.data, identity)) {
        clearInvitationToken(identity.publicCode);
        setMessage(DIFFERENT_PIECE);
      } else if (result.data.status === 'available') {
        setProof({ token: submitted, inspection: result.data });
      } else if (['used', 'expired', 'revoked'].includes(result.data.status)) {
        clearInvitationToken(identity.publicCode);
        setMessage(LETTER.answered);
      } else {
        setMessage(UNAVAILABLE);
      }
    } catch {
      if (alive.current && attempt.current === current) setMessage(UNAVAILABLE);
    } finally {
      if (alive.current && attempt.current === current) {
        inFlight.current = false;
        setBusy(false);
      }
    }
  };

  const inspect = (event: React.FormEvent) => {
    event.preventDefault();
    void runInspect(token.trim());
  };

  /* A personal link, held for this page or kept for this tab, opens the letter
     at once. The kept one is what survives a sign in that leaves the page. */
  const opened = useRef<string | null>(null);
  useEffect(() => {
    const stored = initialToken ?? readInvitationToken(identity.publicCode);
    if (!stored || opened.current === stored) return;
    opened.current = stored;
    setToken(stored);
    void runInspect(stored);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialToken, identity.publicCode]);

  const accept = async () => {
    if (!signedIn) {
      if (proof) rememberAccept(proof.token);
      onNeedSignIn?.();
      return;
    }
    if (inFlight.current || !proof || proof.token !== token.trim()
      || proof.inspection.status !== 'available' || !matchesPiece(proof.inspection, identity)) return;
    const current = ++attempt.current;
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    try {
      const result = await redeemFirstBindInvitation(proof.token);
      if (!alive.current || attempt.current !== current) return;
      if (result.ok === false) {
        if (settledRefusal(result.error)) clearInvitationToken(identity.publicCode);
        setProof(null);
        setMessage(refusal(result.error));
      } else if (result.data?.pieceId !== identity.artworkId) {
        setProof(null);
        setMessage(UNAVAILABLE);
      } else {
        clearInvitationToken(identity.publicCode);
        setProof(null);
        setToken('');
        releaseInvitation();
        setCompleted(true);
        await onRedeemed();
      }
    } catch {
      if (alive.current && attempt.current === current) setMessage(UNAVAILABLE);
    } finally {
      if (alive.current && attempt.current === current) {
        inFlight.current = false;
        setBusy(false);
      }
    }
  };

  /* Accepted before signing in: once the letter has been read again in their
     name, that same yes counts. */
  useEffect(() => {
    if (signedIn && proof && !busy && takeAccept(proof.token)) void accept();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn, proof, busy]);

  return (
    <Ground light="j" pad="44px 30px 30px">
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 16 }}>
        <Eyebrow>{identity.title}</Eyebrow>
        {!completed && <TLink onClick={leave}>Back</TLink>}
      </div>
      {completed ? <div style={{ flex: 1 }} /> : proof ? (
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <Eyebrow>{LETTER.eyebrow}</Eyebrow>
          <h1 style={{ fontFamily: F.display, fontWeight: 300, fontSize: 34, lineHeight: 1.12, color: C.ink, margin: '20px 0 0' }}>
            {identity.title} is waiting
          </h1>
          <p style={{ fontFamily: F.body, fontSize: 15, lineHeight: 1.7, color: C.inkBody, margin: '22px 0 0' }}>{proof.inspection.newBuyer ? NEW_BUYER : LETTER.body}</p>
          {message && <p role="alert" style={{ fontFamily: F.body, color: C.inkBody }}>{message}</p>}
          <div style={{ marginTop: 30 }}>
            {busy ? <p style={{ fontFamily: F.body, color: C.inkQuiet }}>Opening</p>
              : <Brass full onClick={accept}>{LETTER.accept}</Brass>}
          </div>
          <div style={{ marginTop: 16, textAlign: 'center' }}><TLink onClick={leave}>{LETTER.decline}</TLink></div>
        </div>
      ) : (
        <form onSubmit={inspect} style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <h1 style={{ fontFamily: F.display, fontWeight: 300, fontSize: 34, color: C.ink, margin: '0 0 25px' }}>Invitation</h1>
          <label htmlFor="first-bind-invitation" style={{ fontFamily: F.label, fontSize: small(11), letterSpacing: '.14em', textTransform: 'uppercase', color: C.inkBody }}>Invitation</label>
          <input id="first-bind-invitation" type="password" value={token}
            autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
            data-lpignore="true" data-1p-ignore="true" data-bwignore="true" data-form-type="other"
            onChange={event => {
              attempt.current += 1;
              setToken(event.target.value);
              setProof(null);
              setMessage(null);
              setBusy(false);
              inFlight.current = false;
            }}
            style={{ marginTop: 10, padding: '13px 14px', width: '100%', boxSizing: 'border-box', background: 'rgba(0,0,0,.28)', border: `1px solid ${C.hairStrong}`, color: C.ink, fontFamily: F.body, fontSize: 15 }} />
          {message && <p role="alert" style={{ fontFamily: F.body, fontSize: 13, lineHeight: 1.6, color: C.inkBody }}>{message}</p>}
          <button type="submit" disabled={busy || !token.trim()}
            style={{ marginTop: 23, minHeight: 44, border: `1px solid ${C.brassEdge}`, background: C.brass, color: C.ground, fontFamily: F.label, letterSpacing: '.12em', textTransform: 'uppercase', cursor: 'pointer', opacity: busy || !token.trim() ? .5 : 1 }}>
            {busy ? 'Opening' : READ}
          </button>
          {LAUNCH_FLAGS.artExperience && (
            <div style={{ marginTop: 18, textAlign: 'center' }}>
              <a href={`/door?piece=${encodeURIComponent(identity.artworkId)}`}
                style={{ fontFamily: F.body, color: C.inkBody }}>{NO_INVITATION}</a>
            </div>
          )}
        </form>
      )}
    </Ground>
  );
};
