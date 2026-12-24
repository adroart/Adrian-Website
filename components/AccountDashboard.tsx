import React from 'react';
import { Link } from 'react-router-dom';
import AccountLayout, { MANDALA_PROFILE_HANDOFF } from './account/AccountLayout';
import { useAccount } from '../lib/account/useAccount';
import { LAUNCH_FLAGS } from '../launchFlags';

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
