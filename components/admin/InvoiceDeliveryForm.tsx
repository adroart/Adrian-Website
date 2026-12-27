import React, { useEffect, useState } from 'react';
import type { Invoice, InvoiceDelivery } from '../invoices/invoiceTypes';

const errors: Record<string, string> = {
  delivery_not_open: 'Deliveries are not open yet: the database still needs its update (migration 076).',
  invoice_not_paid: 'A piece leaves once its invoice is paid in full.',
  invalid_tracking_link: 'The tracking link must be a full address that starts with https://',
};
const input = 'mt-1 block w-full border border-wood-300 bg-paper-50 px-3 py-2 font-sans text-base text-wood-900';
const label = 'block font-sans text-sm text-wood-800';
const day = (value: string) => new Date(value).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

/** The studio's side of a delivery. The buyer sees it on their invoice page. */
export function InvoiceDeliveryForm({ invoice }: { invoice: Invoice }) {
  const url = `/api/admin/invoices/${invoice.id}/delivery`;
  const [delivery, setDelivery] = useState<InvoiceDelivery | null>(null);
  const [form, setForm] = useState({ carrier: '', trackingNumber: '', trackingUrl: '', insurance: '' });
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);

  const show = (saved: InvoiceDelivery | null) => {
    setDelivery(saved);
    if (saved) setForm({
      carrier: saved.carrier, trackingNumber: saved.trackingNumber,
      trackingUrl: saved.trackingUrl, insurance: saved.insurance,
    });
  };

  useEffect(() => {
    const controller = new AbortController();
    fetch(url, { cache: 'no-store', signal: controller.signal })
      .then(response => response.json())
      .then(data => {
        if (controller.signal.aborted) return;
        if (!data?.ok) throw new Error();
        show(data.delivery);
        setReady(true);
      })
      .catch(() => { if (!controller.signal.aborted) setMessage({ error: true, text: 'The delivery could not be read. Reload the page.' }); });
    return () => controller.abort();
  }, [url]);

  const send = async (payload: object, saved: string) => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      const response = await fetch(url, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok || !data?.ok) throw new Error(errors[data?.error] || 'This could not be saved. Try again.');
      show(data.delivery);
      setMessage({ error: false, text: saved });
    } catch (error) {
      setMessage({ error: true, text: error instanceof Error ? error.message : 'This could not be saved. Try again.' });
    } finally {
      setBusy(false);
    }
  };

  const sent = Boolean(delivery?.sentAt);
  const paid = invoice.status === 'paid';
  const set = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => (
    setForm(previous => ({ ...previous, [key]: event.target.value })));

  return (
    <section className="border border-wood-200 bg-paper-50 p-5" aria-label="Delivery">
      <h2 className="font-serif text-2xl text-wood-900">Delivery</h2>
      <p className="mt-1 font-sans text-sm leading-relaxed text-wood-600">
        {delivery?.damagedAt ? `The buyer says it arrived damaged, ${day(delivery.damagedAt)}.`
          : delivery?.arrivedAt ? `Arrived ${day(delivery.arrivedAt)}.`
          : delivery?.sentAt ? `On its way since ${day(delivery.sentAt)}.`
          : paid ? 'Paid. The buyer sees this on their invoice page once it is on its way.'
          : 'Offer insurance now. The rest opens when the invoice is paid in full.'}
      </p>
      {delivery?.damageNote && <p className="mt-2 whitespace-pre-line border-l border-wood-300 pl-3 font-sans text-sm text-wood-800">{delivery.damageNote}</p>}
      <form className="mt-4" onSubmit={(event) => {
        event.preventDefault();
        void send({ ...form, onItsWay: sent }, 'Saved.');
      }}>
        <fieldset className="space-y-3" disabled={!ready || busy}>
          <label className={label}>Shipping insurance
            <select className={input} value={form.insurance} onChange={set('insurance')}>
              <option value="">Not offered yet</option>
              <option value="insured">They want it</option>
              <option value="declined">They said no</option>
            </select>
          </label>
          {paid && <>
            <label className={label}>Shipping company<input className={input} maxLength={120} value={form.carrier} onChange={set('carrier')} /></label>
            <label className={label}>Tracking number<input className={input} maxLength={120} value={form.trackingNumber} onChange={set('trackingNumber')} /></label>
            <label className={label}>Tracking link<input className={input} type="url" maxLength={600} placeholder="https://" value={form.trackingUrl} onChange={set('trackingUrl')} /></label>
          </>}
          <div className="flex flex-wrap gap-2">
            {paid && !sent && <button type="button" className="studio-sales-primary" onClick={() => send({ ...form, onItsWay: true }, 'The buyer now sees that it is on its way.')}>It is on its way</button>}
            {paid && sent && !delivery?.arrivedAt && <button type="button" className="studio-sales-primary" onClick={() => send({ arrived: true }, 'Marked as arrived.')}>It arrived</button>}
            <button type="submit" className="btn btn-outline">Save details</button>
            {sent && !delivery?.arrivedAt && <button type="button" className="btn btn-outline" onClick={() => send({ ...form, onItsWay: false }, 'Taken back. The buyer no longer sees it as on its way.')}>It has not left yet</button>}
          </div>
        </fieldset>
      </form>
      {message && <p role={message.error ? 'alert' : 'status'} className={`mt-3 font-sans text-sm ${message.error ? 'text-danger' : 'text-wood-800'}`}>{message.text}</p>}
    </section>
  );
}
