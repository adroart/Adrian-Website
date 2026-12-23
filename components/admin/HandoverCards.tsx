/**
 * Making the cards (/admin/succession): the paper that lets several people
 * together carry the registry on (canon/rulings.md H18, utils/handover.ts).
 *
 * The cards are made and printed in this browser. Their words are never sent
 * anywhere; only the key they lead to is, once he has shown that the paper
 * exists by typing words from one card, so that the site can lock each night's
 * file with it. Until then the cards before these stay in use.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { adminUI } from './AdminPage';
import AdminAside from './AdminAside';
import { MOST_CARDS, makeCards } from '../../utils/cards';
import { forgetPrintedCards, newKeyId, printCards, type CardSet } from '../../utils/cardsPaper';

const { Brass, Field, Quiet } = adminUI;

type InUse = { count: number; needed: number; madeAt: string };
type Fresh = CardSet & { key: string; ask: number };

const SAID: Record<string, string> = {
  registry_locked: 'Private registry access expired. Unlock it again.',
  bucket_not_configured: 'The private storage is not set up yet, so the cards cannot be used.',
  copy_key_not_configured: 'The encrypted archive is not configured yet. That comes first.',
};

async function ask(options?: RequestInit): Promise<InUse | null> {
  const response = await fetch('/api/admin/handover', options);
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.ok) throw new Error(SAID[data?.error] ?? 'That did not work. Nothing has changed.');
  return data.cards;
}

const HandoverCards: React.FC = () => {
  const [inUse, setInUse] = useState<InUse | null>(null);
  const [count, setCount] = useState('5');
  const [needed, setNeeded] = useState('3');
  const [fresh, setFresh] = useState<Fresh | null>(null);
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState('');

  useEffect(() => {
    ask().then(setInUse).catch((error: Error) => setSaid(error.message));
    return forgetPrintedCards;
  }, []);

  const make = useCallback(async () => {
    setSaid('');
    const day = new Date().toISOString().slice(0, 10);
    const many = Number(count);
    try {
      const made = await makeCards({ count: many, needed: Number(needed) });
      const set = {
        ...made, needed: Number(needed), keyId: newKeyId(day), madeAt: day,
        ask: crypto.getRandomValues(new Uint8Array(1))[0] % many,
      };
      setFresh(set);
      setTyped('');
      await printCards(set);
    } catch {
      setSaid(`At least two cards must open it together, with at least one to spare, and ${MOST_CARDS} cards at most.`);
    }
  }, [count, needed]);

  const stop = () => {
    forgetPrintedCards();
    setFresh(null);
    setTyped('');
    setSaid('');
  };

  const start = async () => {
    if (!fresh) return;
    if (typed.toLowerCase().split(/[^a-z]+/).filter(Boolean).join(' ') !== fresh.cards[fresh.ask].slice(-4).join(' ')) {
      setSaid('That is not what the paper should say. Check it, or print again.');
      return;
    }
    setBusy(true);
    try {
      const { key, keyId, needed: together, cards } = fresh;
      const now = await ask({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, keyId, needed: together, count: cards.length }),
      });
      stop();
      setInUse(now);
      setSaid('These cards are in use now. Give each person theirs, with a copy of the file.');
    } catch (error) {
      setSaid((error as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-ceremony mt-14">
      <h3>The cards</h3>
      <p className="admin-quiet">
        {inUse
          ? `In use since ${new Date(inUse.madeAt).toLocaleDateString()}: ${inUse.count} cards, and any ${inUse.needed} open it.`
          : 'No cards have been made yet.'}
      </p>
      {!fresh && (
        <>
          <p className="admin-say">
            Each card is one printed page for one person. A few of them together open a small file: the pieces,
            who keeps each one, their history, and how keepers sign in. It is what someone needs to carry this on.
          </p>
          <AdminAside label="The detail">
            <p className="admin-quiet">
              Your invoices, inquiries, letters and prices are not in the file, and neither is anything a keeper
              wrote. The words on the cards are never sent anywhere. New cards do not undo old ones: old cards
              still open the files that were made while they were in use.
            </p>
          </AdminAside>
          <div className="grid gap-5 mt-6 max-w-sm">
            <Field label="How many cards" value={count} onChange={setCount} />
            <Field label="How many open it together" value={needed} onChange={setNeeded} />
          </div>
          <div className="admin-shelf mt-6">
            <Brass onClick={() => void make()}>{inUse ? 'Print new cards' : 'Print the cards'}</Brass>
            {inUse && <a className="underline underline-offset-4" href="/api/admin/handover?file" download>Save the file for the card holders</a>}
          </div>
        </>
      )}
      {fresh && (
        <>
          <p className="admin-say">
            When they are printed, type the last four words of card {fresh.ask + 1} from the paper. The words are
            not shown again, and these cards do nothing until you have done this.
          </p>
          <div className="mt-6 max-w-sm"><Field label="The last four words" value={typed} onChange={setTyped} /></div>
          <div className="admin-shelf mt-6">
            <Brass onClick={() => void start()}>{busy ? 'Saving' : 'Use these cards'}</Brass>
            <Quiet onClick={() => void printCards(fresh)}>Print again</Quiet>
            <Quiet onClick={stop}>Cancel</Quiet>
          </div>
        </>
      )}
      {said && <p className="admin-quiet" role="status">{said}</p>}
    </div>
  );
};

export default HandoverCards;
