import React, { useState } from 'react';
import { AdminAlert } from './AdminPage';
import { buildInvitationLink } from '../../utils/invitationLink';
import { siteOrigin } from '../../utils/v2/mount';

const buttonClass = 'btn btn-outline';

/**
 * The one-time view of a fresh invitation: the ready link for the collector when
 * the piece has a plate, the raw token under it, and a warning that neither can
 * be shown again. The parent owns the token and clears it on dismiss.
 */
export const InvitationSecret: React.FC<{
  token: string;
  publicCode?: string | null;
  origin?: string;
  /** the parent's dismiss control, so each screen owns how its secret is cleared */
  children?: React.ReactNode;
}> = ({ token, publicCode, origin = siteOrigin(), children }) => {
  const link = buildInvitationLink(origin, publicCode, token);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };
  return (
    <AdminAlert tone="warning" live>
      <p className="font-semibold">
        {link ? 'Copy this link now. It cannot be shown again.' : 'Copy this token now. It cannot be shown again.'}
      </p>
      {link ? (
        <>
          <p data-testid="invitation-link" className="font-mono break-all select-all mt-2">{link}</p>
          <button type="button" onClick={() => void copy()} className={`${buttonClass} mt-3`}>
            {copied ? 'Link copied' : 'Copy link'}
          </button>
          <p className="mt-4 text-sm">The token on its own, if you need it:</p>
        </>
      ) : (
        <p className="mt-2 text-sm">The link appears once the piece has a plate.</p>
      )}
      <p data-testid="invitation-token" className="font-mono break-all select-all mt-2">{token}</p>
      {children}
    </AdminAlert>
  );
};

export default InvitationSecret;
