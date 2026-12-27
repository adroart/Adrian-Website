import React, { useState } from 'react';
import type { InvoiceDelivery } from './invoiceTypes';

const day = (value: string) => new Date(value).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
const body = 'font-sans text-sm leading-relaxed text-wood-700';

/**
 * What follows a paid invoice, on the page the buyer already has: waiting to
 * leave, on its way, arrived, or arrived damaged. The buyer answers here.
 * `token` is null in the studio's preview, where nothing can be answered.
 */
export function InvoiceDeliveryStatus({ token, delivery, onChange }: {
  token: string | null;
  delivery: InvoiceDelivery | null;
  onChange: (delivery: InvoiceDelivery) => void;
}) {
  const [reporting, setReporting] = useState(false);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const tell = async (damaged: boolean) => {
    if (busy || !token) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/invoices/${encodeURIComponent(token)}/arrival`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(damaged ? { damaged, note } : { damaged }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) throw new Error('not_saved');
      onChange(data.delivery);
      setReporting(false);
      setNote('');
    } catch {
      setError('This could not be saved. Please try again, or write to Adrian.');
    } finally {
      setBusy(false);
    }
  };

  if (!delivery?.sentAt) {
    return <p className={body}>When it is on its way, this page will show it.</p>;
  }

  const { carrier, trackingNumber, trackingUrl, insurance, sentAt, arrivedAt, damagedAt, damageNote } = delivery;
  return (
    <div className="space-y-2">
      <h2 className="font-serif text-2xl leading-tight text-wood-900">
        {damagedAt ? 'Arrived damaged' : arrivedAt ? 'Arrived' : 'On its way'}
      </h2>
      <p className={body}>
        Sent {day(sentAt)}{carrier && ` with ${carrier}`}.
        {arrivedAt && ` Arrived ${day(arrivedAt)}.`}
        {insurance === 'insured' && ' Insured through the shipping company.'}
      </p>
      {(trackingNumber || trackingUrl) && (
        <p className={`${body} [overflow-wrap:anywhere]`}>
          {trackingNumber && <>Tracking number {trackingNumber}. </>}
          {trackingUrl && !arrivedAt && (
            <a href={trackingUrl} target="_blank" rel="noreferrer" className="text-bronze-700 underline">See where it is</a>
          )}
        </p>
      )}
      {damagedAt && (
        <>
          <p className={body}>Adrian has what you wrote. Keep the piece and all its packing as they are until he answers.</p>
          <p className={`${body} whitespace-pre-line border-l border-wood-300 pl-3`}>{damageNote}</p>
        </>
      )}
      {token && !reporting && !damagedAt && (
        <div className="invoice-print-hide flex flex-wrap gap-2 pt-1">
          {!arrivedAt && <button type="button" className="btn btn-primary" disabled={busy} onClick={() => tell(false)}>It arrived</button>}
          <button type="button" className="btn btn-outline" disabled={busy} onClick={() => setReporting(true)}>It arrived damaged</button>
        </div>
      )}
      {token && reporting && (
        <form className="invoice-print-hide space-y-2 pt-1" onSubmit={(event) => { event.preventDefault(); void tell(true); }}>
          <label className="block font-sans text-sm text-wood-900" htmlFor="damage-note">What happened to it?</label>
          <textarea
            id="damage-note"
            required
            rows={4}
            maxLength={2000}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="block w-full border border-wood-300 bg-paper-50 px-3 py-2 font-sans text-base text-wood-900"
          />
          <p className="font-sans text-xs text-wood-600">Take photographs of the piece and the box, and keep all the packing.</p>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="btn btn-primary" disabled={busy || !note.trim()}>{busy ? 'Sending' : 'Tell Adrian'}</button>
            <button type="button" className="btn btn-outline" disabled={busy} onClick={() => setReporting(false)}>Back</button>
          </div>
        </form>
      )}
      {error && <p role="alert" className="font-sans text-sm text-danger">{error}</p>}
    </div>
  );
}
