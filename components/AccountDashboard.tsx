import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import AccountLayout, { MANDALA_PROFILE_HANDOFF } from './account/AccountLayout';
import { useAccount } from '../lib/account/useAccount';
import { LAUNCH_FLAGS } from '../launchFlags';
import { FULL_ARCHIVE } from '../data/mockData';
import { displayTitle } from './v2/workDisplay';
import ArtImage from './ArtImage';

type KeptPiece = { artworkId: string; publicCode: string };

/**
 * The pieces this person looks after, first on their account, so someone who comes back a year later finds
 * their piece without having it in front of them (walk of 29 December 2026: the account said nothing of it).
 */
const YourPieces: React.FC = () => {
  const { isSignedIn, fetchAuthed } = useAccount();
  const [pieces, setPieces] = useState<KeptPiece[]>([]);
  const ask = useRef(fetchAuthed);
  ask.current = fetchAuthed;
  useEffect(() => {
    if (!isSignedIn) { setPieces([]); return undefined; }
    let live = true;
    ask.current('/api/keeper/piece?mine=1')
      .then((r) => (r.ok ? r.json() : null))
      .then((body: { pieces?: KeptPiece[] } | null) => { if (live && Array.isArray(body?.pieces)) setPieces(body.pieces); })
      .catch(() => {});
    return () => { live = false; };
  }, [isSignedIn]);
  return (
    <>
      {pieces.map(({ artworkId, publicCode }) => {
        const art = FULL_ARCHIVE.find((a) => a.id === artworkId);
        return (
          <Link
            key={publicCode}
            to={`/works/${encodeURIComponent(artworkId)}?instance=${encodeURIComponent(publicCode)}`}
            className="flex items-center gap-5 p-6 border border-wood-200 rounded hover:border-bronze-500/60 transition-colors sm:col-span-2"
            data-your-piece={artworkId}
          >
            {art?.coverImage && <span className="block w-20 shrink-0" aria-hidden="true"><ArtImage publicId={art.coverImage} alt="" variant="tile" className="w-full h-auto" /></span>}
            <span>
              <span className="block font-display text-xl text-wood-900 mb-1">{art ? displayTitle(art) : artworkId}</span>
              <span className="block font-serif text-sm text-wood-700">Registered · a light in the Resonant Grid</span>
            </span>
          </Link>
        );
      })}
    </>
  );
};

const AccountDashboard: React.FC = () => {
  const { email } = useAccount();

  return (
    <AccountLayout title="Your account">
      {email && (
        <p className="font-serif text-wood-700 mb-8">
          Signed in as <span className="text-wood-900">{email}</span>.
        </p>
      )}

      <div className="grid sm:grid-cols-2 gap-6">
        {LAUNCH_FLAGS.livingLegacy && <YourPieces />}
        <a
          href={MANDALA_PROFILE_HANDOFF}
          className="block p-6 border border-wood-200 rounded hover:border-bronze-500/60 transition-colors"
        >
          <div className="font-label text-micro uppercase tracking-[0.28em] text-bronze-600 mb-3">
            Hologenetic Profile
          </div>
          <div className="font-display text-xl text-wood-900 mb-1">
            Your birth chart
          </div>
          <p className="font-serif text-sm text-wood-700">
            Enter your birth data once and your eleven positions follow you
            through every reading on Mandala Codes.
          </p>
        </a>

        {LAUNCH_FLAGS.artExperience && (
          <Link
            to="/words"
            className="block p-6 border border-wood-200 rounded hover:border-bronze-500/60 transition-colors"
          >
            <div className="font-display text-xl text-wood-900 mb-1">
              Your words
            </div>
            <p className="font-serif text-sm text-wood-700">
              Everything you wrote, and adding to it.
            </p>
          </Link>
        )}

        <Link
          to="/account/orders"
          className="block p-6 border border-wood-200 rounded hover:border-bronze-500/60 transition-colors"
        >
          <div className="font-label text-micro uppercase tracking-[0.28em] text-bronze-600 mb-3">
            Orders
          </div>
          <div className="font-display text-xl text-wood-900 mb-1">
            Past purchases
          </div>
          <p className="font-serif text-sm text-wood-700">
            Review what you have acquired and link to receipts.
          </p>
        </Link>

        <Link
          to="/account/collections"
          className="block p-6 border border-wood-200 rounded hover:border-bronze-500/60 transition-colors sm:col-span-2"
        >
          <div className="font-label text-micro uppercase tracking-[0.28em] text-bronze-600 mb-3">
            Collections
          </div>
          <div className="font-display text-xl text-wood-900 mb-1">
            Saved pieces and cards
          </div>
          <p className="font-serif text-sm text-wood-700">
            Gather oracle cards, artworks, and products into named groupings.
          </p>
        </Link>

        {LAUNCH_FLAGS.livingLegacy && (
          <Link
            to="/account/contributor-access"
            className="block p-6 border border-wood-200 rounded hover:border-bronze-500/60 transition-colors sm:col-span-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-bronze-500 focus-visible:ring-offset-2"
          >
            <div className="font-label text-label uppercase tracking-[0.28em] text-bronze-600 mb-3">
              Contributor access
            </div>
            <div className="font-display text-xl text-wood-900 mb-1">
              Accept an artwork invitation
            </div>
            <p className="font-serif text-base text-wood-700">
              Privately inspect a one-time invitation and accept access to its exact artwork.
            </p>
          </Link>
        )}
      </div>

      <p className="mt-10">
        <a
          href={`/api/auth/handoff?next=${encodeURIComponent('/account')}`}
          className="font-serif text-sm text-bronze-600 hover:text-bronze-700"
        >
          Continue to the oracle
        </a>
      </p>
    </AccountLayout>
  );
};

export default AccountDashboard;
