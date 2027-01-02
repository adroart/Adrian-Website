import React, { useState } from 'react';
import { Link } from 'react-router-dom';

import type { Artwork } from '../../../types';
import type { InquiryRouterState } from '../../../utils/inquiryLink';
import { arriveAtSent } from './arriveAtSent';
import AskStage from './AskStage';
import NotEmailed from './NotEmailed';
import { INQUIRE_WORDS, PURCHASE_WORDS, WHATSAPP_NUMBER } from './doors';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Asking to buy one piece, on version 2: the live purchase request (components/Inquire.tsx), its words, its
 * fields and what it sends all unchanged, in the same boxed panel as a commission and beside the piece itself.
 */
const PurchaseRequest: React.FC<{ art: Artwork; ask: InquiryRouterState }> = ({ art, ask }) => {
  const [form, setForm] = useState({ name: '', email: '', vision: '', location: '' });
  const [state, setState] = useState<'asking' | 'sending' | 'sent' | 'error'>('asking');
  const [error, setError] = useState('');
  const [tried, setTried] = useState(false);
  const [unsent, setUnsent] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const name = form.name.trim();
  const email = form.email.trim();
  const title = ask.piece ?? art.title;
  const addOns = ask.addOns ?? [];
  const sending = state === 'sending';

  const facts = [
    { label: 'Size', value: ask.size },
    { label: 'Add-ons', value: addOns.join(', ') },
    // "Confirm availability" is an instruction on a button, not an answer beside a label.
    { label: 'Availability', value: ask.availability === 'Confirm availability' ? 'To be confirmed' : ask.availability },
  ].filter((f) => f.value);

  const mailto = `mailto:${INQUIRE_WORDS.email}?subject=${encodeURIComponent(`Purchase Request: ${title}`)}&body=${encodeURIComponent([
    `Name: ${name}`, `Email: ${email}`, '', `Piece: ${title}`, `Artwork ID: ${art.id}`,
    ...facts.map((f) => `${f.label}: ${f.value}`),
    ...(ask.price ? [`Price: ${ask.price}`] : []),
    ...(form.vision ? ['', `Notes: ${form.vision}`] : []),
    ...(ask.mandalaCard !== undefined ? [`Source: Mandala Codes · Card ${ask.mandalaCard}`] : []),
    ...(form.location ? [`Shipping destination: ${form.location}`] : []),
  ].join('\n'))}`;

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name || !EMAIL.test(email)) {
      setTried(true);
      const el = e.currentTarget;
      requestAnimationFrame(() => el.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
      return;
    }
    setState('sending');
    try {
      const res = await fetch('/api/inquire', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          commissionType: 'personal',
          budget: '',
          pieceId: art.id,
          pieceTitle: title,
          ...(ask.mandalaCard !== undefined ? { source: 'mandalacodes', cardNumber: ask.mandalaCard } : {}),
          inquiryType: 'purchase',
          purchaseSize: ask.size ?? '',
          purchaseAddOns: addOns,
          purchaseAvailability: ask.availability ?? '',
          purchasePrice: ask.price ?? '',
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error((data as { error?: string })?.error || 'Submission failed.');
      }
      // Kept by the studio, but the email that tells Adrian did not go out.
      const result = await res.json().catch(() => ({}));
      setUnsent((result as { emailed?: boolean })?.emailed === false);
      setState('sent');
      window.dispatchEvent(new CustomEvent('inquiry_submitted', { detail: { commissionType: 'personal', budget: '' } }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed.');
      setState('error');
    }
  };

  const nameBad = tried && !name;
  const emailBad = tried && !EMAIL.test(email);

  return (
    <AskStage art={art} size={ask.size} price={ask.price}>
      {state === 'sent' ? (
        <div ref={arriveAtSent} tabIndex={-1} className="v2c-sent flex flex-col gap-4" role="status" data-sent>
          <h2 id="ask-heading" className="v2c-ask-title">{PURCHASE_WORDS.sentTitle}</h2>
          {unsent ? <NotEmailed mailto={mailto} /> : <p className="v2c-read">{PURCHASE_WORDS.sentLine(title)}</p>}
          <p className="v2c-read text-v2-paper-muted" data-sent-next>{PURCHASE_WORDS.sentNext}</p>
          <div className="border-t border-v2-paper-muted/30 mt-4 pt-6 flex flex-col gap-3">
            <p className="v2c-label">{INQUIRE_WORDS.whileYouWait}</p>
            <div className="flex flex-wrap gap-x-6 gap-y-2 v2c-read">
              <Link to="/creations" className="v2-link">Explore the works</Link>
              <Link to="/writings" className="v2-link">Read the Writings</Link>
            </div>
          </div>
        </div>
      ) : (
        <form className="flex flex-col gap-8" onSubmit={submit} noValidate data-purchase-request>
          <h2 id="ask-heading" className="v2c-ask-title">{PURCHASE_WORDS.title}</h2>
          <dl className="v2a-facts-list">
            {facts.map((f) => <div key={f.label} className="v2a-fact"><dt>{f.label}</dt><dd>{f.value}</dd></div>)}
            {ask.price && <div className="v2a-fact v2a-fact-price"><dt>Price</dt><dd data-ask-price>{ask.price}</dd></div>}
          </dl>
          <fieldset disabled={sending} className="v2c-part">
            <legend className="sr-only">{PURCHASE_WORDS.title}</legend>
            <div className="grid sm:grid-cols-2 gap-6">
              <div className="flex flex-col gap-2">
                <label htmlFor="buy-name" className="v2c-label">{INQUIRE_WORDS.nameLabel}</label>
                <input id="buy-name" type="text" className="v2c-box" value={form.name} autoComplete="name" onChange={set('name')} aria-invalid={nameBad || undefined} aria-describedby={nameBad ? 'buy-name-error' : undefined} />
                {nameBad && <p id="buy-name-error" role="alert" className="font-body text-sm text-v2-paper-ink">Please enter your name</p>}
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor="buy-email" className="v2c-label">{INQUIRE_WORDS.emailLabel}</label>
                <input id="buy-email" type="email" className="v2c-box" value={form.email} autoComplete="email" onChange={set('email')} aria-invalid={emailBad || undefined} aria-describedby={emailBad ? 'buy-email-error' : undefined} />
                {emailBad && <p id="buy-email-error" role="alert" className="font-body text-sm text-v2-paper-ink">{email ? 'Please enter a valid email' : 'Please enter your email'}</p>}
              </div>
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="buy-place" className="v2c-label">{PURCHASE_WORDS.shipping}</label>
              <input id="buy-place" type="text" className="v2c-box" maxLength={180} value={form.location} onChange={set('location')} aria-describedby="buy-place-hint" />
              <p id="buy-place-hint" className="font-body text-sm text-v2-paper-muted">{PURCHASE_WORDS.shippingHint}</p>
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="buy-notes" className="v2c-label">{PURCHASE_WORDS.notes}</label>
              <textarea id="buy-notes" rows={3} className="v2c-box" value={form.vision} placeholder={PURCHASE_WORDS.notesPlaceholder} onChange={set('vision')} />
            </div>
          </fieldset>
          {state === 'error' && (
            <p className="font-body text-sm text-v2-paper-ink" role="alert">
              {error} <a href={mailto} className="v2-link">Send via email instead</a>.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <button type="submit" className="v2c-send" disabled={sending}>{sending ? 'Sending...' : PURCHASE_WORDS.send}</button>
            <p className="font-body text-sm text-v2-paper-muted">
              {PURCHASE_WORDS.nothingYet}{' '}
              {INQUIRE_WORDS.direct} <a href={`mailto:${INQUIRE_WORDS.email}`} className="v2-link">{INQUIRE_WORDS.email}</a>
              {' · '}<a href={`https://wa.me/${WHATSAPP_NUMBER}`} target="_blank" rel="noopener noreferrer" className="v2-link">WhatsApp</a>
            </p>
          </div>
        </form>
      )}
    </AskStage>
  );
};

export default PurchaseRequest;
