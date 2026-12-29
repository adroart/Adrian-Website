import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';

import { FULL_ARCHIVE, setAddedWorks } from '../../data/mockData';
import { addPhoto } from '../../utils/addedPhotos';
import {
  ADDED_FAMILIES,
  ADDED_PHOTO_BASE,
  ADDED_PHOTOS_MAX,
  ADDED_SIZES_MAX,
  PREVIEW_KEY,
  PREVIEW_PARAM,
  addedSizeLabel,
  cleanAddedWork,
  isSquareFamily,
  missingToShow,
  shapeDiffers,
  toArtwork,
  type AddedFamily,
  type AddedPhoto,
  type AddedWork,
} from '../../utils/addedWorks';
import { formatPrice } from '../../utils/formatPrice';
import { img } from '../../utils/media';
import { piecePath } from '../../utils/pieceSlug';
import { withMount } from '../../utils/v2/mount';
import { suggestNextArtworkId } from '../registry/artworkChoices';
import { AdminAlert, AdminPage, AdminPageHeader, AdminSection } from './AdminPage';

/**
 * Add a new work: its photographs, sizes and price, a look at its page, and
 * Adrian's yes. Then it is among his works without anyone changing files
 * (utils/addedWorks.ts). Nothing here registers a piece or counts stock.
 */
type SizeRow = { key: number; width: string; height: string; price: string };
type Named = { id: string; title: string; series: string | null };

interface Form {
  /** Its number, once it has one that must stay: a saved work, or one named in the registry. */
  id: string | null;
  /** The version this edit began from; null for a work not saved yet. */
  edits: string | null;
  /** The registry holds the name, so it is not changed here. */
  nameFixed: boolean;
  shown: boolean;
  title: string;
  family: AddedFamily;
  photos: AddedPhoto[];
  sizes: SizeRow[];
  made: AddedWork['made'];
  material: string;
  year: string;
  light: boolean;
  words: string;
}

let rowKey = 0;
const blankRow = (): SizeRow => ({ key: (rowKey += 1), width: '', height: '', price: '' });

const emptyForm = (): Form => ({
  id: null, edits: null, nameFixed: false, shown: false, title: '', family: 'mandala', photos: [], sizes: [blankRow()],
  made: 'order', material: '', year: String(new Date().getFullYear()), light: false, words: '',
});

const formOf = (work: AddedWork, nameFixed: boolean): Form => ({
  id: work.id, edits: work.updatedAt, nameFixed, shown: work.shown, title: work.title, family: work.family, photos: work.photos,
  sizes: work.sizes.length
    ? work.sizes.map((s) => ({ ...blankRow(), width: String(s.widthCm), height: String(s.heightCm), price: s.price === null ? '' : String(s.price) }))
    : [blankRow()],
  made: work.made, material: work.material, year: work.year, light: work.light, words: work.words,
});

const familyOf = (id: string): AddedFamily =>
  (Object.keys(ADDED_FAMILIES) as AddedFamily[]).find((key) => id.startsWith(`${ADDED_FAMILIES[key].prefix}-`)) ?? 'signature';

const WORDS: Record<string, string> = {
  title_needed: 'Give it a name first.',
  invalid_photos: 'One of the photographs did not save. Take it off and add it again.',
  photo_incomplete: 'One of the photographs did not save completely. Take it off and add it again.',
  photo_needed: 'Add a photograph first.',
  size_needed: 'Add its size first.',
  year_needed: 'Say which year it was made.',
  invalid_size: 'A size needs both its width and its height, in centimetres.',
  size_twice: 'The same size is written twice.',
  invalid_price: 'Write the price as a whole number of US dollars, like 450.',
  invalid_year: 'Write the year with four numbers, like 2026.',
  name_taken: 'Another of your works already has this name. Each needs its own, because the name is its address.',
  number_taken: 'That number was just taken by another work. Reload this page and try again.',
  registry_name_differs: 'This work is already in your registry under another name, and the name on its record stays. Write that same name here.',
  changed_elsewhere: 'This work was changed in another window. Reload this page to see the newest version.',
  still_shown: 'Take it off your site first.',
  not_a_photo: 'That file is not a photograph. Use a JPEG, PNG, WebP or iPhone photograph.',
  photo_unreadable: 'That photograph could not be opened. Try saving it as a JPEG first.',
  photo_too_large: 'That photograph is too large. Try one under 40 MB.',
  unauthorized: 'You have been signed out. Sign in again in another tab, then try once more. What you wrote here is still here.',
};
const wordsFor = (caught: unknown) =>
  WORDS[caught instanceof Error ? caught.message : ''] ?? 'That did not save. Nothing was changed. Check your connection and try again.';

async function call(url: string, init?: RequestInit) {
  const response = await fetch(url, { credentials: 'include', cache: 'no-store', ...init });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data?.ok === false) throw new Error(typeof data?.error === 'string' ? data.error : `http_${response.status}`);
  return data;
}

const photoSrc = (photo: AddedPhoto, w: number) => img(`${ADDED_PHOTO_BASE}${photo.id}`, { w });

const field = 'border border-wood-300 bg-transparent px-3 py-2 font-body text-base text-wood-900 w-full';
const tall = { minHeight: 'var(--control-h)' };
const label = 'flex flex-col gap-1 font-body text-sm text-wood-800';

/** A name above its box. The box is not inside the label: the desk frames a label that holds one. */
const Field: React.FC<{ name: string; className?: string; children: (id: string) => React.ReactNode }> = ({ name, className = '', children }) => {
  const id = useId();
  return <div className={`${label} ${className}`}><label htmlFor={id}>{name}</label>{children(id)}</div>;
};

const NewWork: React.FC = () => {
  const picker = useRef<HTMLInputElement>(null);
  const [works, setWorks] = useState<AddedWork[]>([]);
  const [named, setNamed] = useState<Named[]>([]);
  const [ready, setReady] = useState(false);
  const [form, setForm] = useState<Form>(emptyForm);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const [looked, setLooked] = useState(false);
  const [throwing, setThrowing] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const change = (part: Partial<Form>) => { setForm((now) => ({ ...now, ...part })); setDone(''); setThrowing(false); };

  const load = useCallback(async () => {
    try {
      // Names given in the registry are a help, not a need: without them this page still works.
      const [mine, registry] = await Promise.all([
        call('/api/admin/added-works'),
        call('/api/admin/artworks').catch(() => ({ artworks: [] })),
      ]);
      const list: AddedWork[] = mine.works ?? [];
      setWorks(list);
      setNamed(registry.artworks ?? []);
      setReady(true);
      return { list, names: (registry.artworks ?? []) as Named[] };
    } catch (caught) {
      setError(caught instanceof Error && caught.message === 'unauthorized' ? WORDS.unauthorized : 'Your added works could not be read. Reload this page to try again.');
      return null;
    }
  }, []);
  useEffect(() => {
    void load().then((found) => {
      const asked = new URLSearchParams(window.location.search).get('work');
      if (!found || !asked) return;
      const work = found.list.find((one) => one.id === asked);
      const name = found.names.find((one) => one.id === asked);
      if (work) setForm(formOf(work, !!name));
      else if (name && !FULL_ARCHIVE.some((art) => art.id === asked)) begin(name);
    });
  }, [load]); // eslint-disable-line react-hooks/exhaustive-deps

  const waiting = useMemo(
    () => named.filter((one) => !FULL_ARCHIVE.some((art) => art.id === one.id) && !works.some((work) => work.id === one.id)),
    [named, works],
  );
  const number = useMemo(() => form.id ?? suggestNextArtworkId(
    [...FULL_ARCHIVE.map((art) => art.id), ...works.map((work) => work.id), ...named.map((one) => one.id)],
    ADDED_FAMILIES[form.family].prefix,
  ), [form.id, form.family, works, named]);

  const asked = {
    ...form,
    id: number,
    sizes: form.sizes
      .filter((row) => row.width.trim() || row.height.trim() || row.price.trim())
      .map((row) => ({
        widthCm: row.width.replace(',', '.'),
        heightCm: (row.height.trim() || (isSquareFamily(form.family) ? row.width : '')).replace(',', '.'),
        price: row.price.replace(/[$,\s]/g, ''),
      })),
  };
  const checked = cleanAddedWork(asked);
  const work: AddedWork | null = 'value' in checked ? { ...checked.value, shown: form.shown, createdAt: '', updatedAt: '' } : null;
  const missing = work ? missingToShow(work) : [];
  const art = work && !missing.length ? toArtwork(work) : null;
  const largest = work?.sizes[work.sizes.length - 1];

  function begin(name: Named) {
    setForm({ ...emptyForm(), id: name.id, nameFixed: true, title: name.title, family: familyOf(name.id) });
    setError('');
    setDone('');
    setLooked(false);
    top.current?.scrollIntoView({ block: 'start' });
  }

  const open = (one: AddedWork) => {
    setForm(formOf(one, named.some((name) => name.id === one.id)));
    setError('');
    setDone('');
    setLooked(false);
    top.current?.scrollIntoView({ block: 'start' });
  };

  const addPhotos = async (files: FileList | null) => {
    const chosen = [...(files ?? [])].slice(0, ADDED_PHOTOS_MAX - form.photos.length);
    if (!chosen.length) return;
    setError('');
    try {
      for (const [i, file] of chosen.entries()) {
        setBusy(chosen.length > 1 ? `Adding photograph ${i + 1} of ${chosen.length}` : 'Adding the photograph');
        const photo = await addPhoto(file);
        setForm((now) => ({ ...now, photos: [...now.photos, photo] }));
      }
    } catch (caught) {
      setError(wordsFor(caught));
    } finally {
      setBusy('');
    }
  };

  const save = async (shown: boolean, said: string) => {
    if ('error' in checked) { setError(wordsFor(new Error(checked.error))); return; }
    setBusy(shown ? 'Putting it on your site' : 'Saving');
    setError('');
    setDone('');
    try {
      const data = await call('/api/admin/added-works', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ work: checked.value, shown, edits: form.edits }),
      });
      const kept = data.work as AddedWork;
      const next = [...works.filter((one) => one.id !== kept.id), kept];
      setWorks(next);
      setForm(formOf(kept, form.nameFixed));
      setDone(said);
      // This window and this browser's kept copy of the list know it at once; other visitors within a minute.
      setAddedWorks(next.filter((one) => one.shown));
      void fetch('/api/added-works', { cache: 'reload' }).catch(() => undefined);
    } catch (caught) {
      setError(wordsFor(caught));
    } finally {
      setBusy('');
    }
  };

  const throwAway = async () => {
    setBusy('Removing the draft');
    setError('');
    try {
      await call(`/api/admin/added-works?id=${form.id}`, { method: 'DELETE' });
      setWorks((now) => now.filter((one) => one.id !== form.id));
      setForm(emptyForm());
      setDone('The draft is gone.');
    } catch (caught) {
      setError(wordsFor(caught));
    } finally {
      setBusy('');
    }
  };

  /** The real page, with this draft on it, in this browser only. */
  const look = (phone: boolean) => {
    if (!work || !art) return;
    try {
      window.localStorage.setItem(PREVIEW_KEY, JSON.stringify(work));
    } catch {
      setError('This browser would not keep the draft for a moment, so its page cannot be tried here.');
      return;
    }
    setLooked(true);
    window.open(withMount(`${piecePath(art)}?${PREVIEW_PARAM}=${work.id}`), phone ? 'work-on-a-phone' : 'work-page', phone ? 'width=390,height=844' : undefined);
  };

  const setRow = (key: number, part: Partial<SizeRow>) =>
    change({ sizes: form.sizes.map((row) => (row.key === key ? { ...row, ...part } : row)) });
  const setPhotos = (photos: AddedPhoto[]) => change({ photos });
  const square = isSquareFamily(form.family);
  const needs = [
    ...(form.title.trim() ? [] : ['its name']),
    ...(form.photos.length ? [] : ['a photograph']),
    ...(asked.sizes.length ? [] : ['its size']),
    ...(form.year.trim() ? [] : ['the year it was made']),
  ];

  return (
    <AdminPage width="medium">
      <div ref={top}>
        <AdminPageHeader
          eyebrow="Artwork"
          title={form.edits ? form.title : 'Add a new work'}
          description="Give it a photograph, its size and its price. Look at its page. When you say yes, it takes its place among your works."
        />
      </div>
      {error && !ready && <AdminAlert tone="error" live>{error}</AdminAlert>}

      {ready && (
        <>
          {(works.length > 0 || waiting.length > 0) && (
            <AdminSection title="Works you have begun">
              <ul className="divide-y divide-wood-200 border-y border-wood-200" data-added-works>
                {works.map((one) => (
                  <li key={one.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <span className="font-body text-base text-wood-900">{one.title} <span className="text-wood-700">· {one.shown ? 'on your site' : 'saved, only you can see it'}</span></span>
                    <button type="button" className="btn btn-outline" disabled={!!busy || form.id === one.id} onClick={() => open(one)}>{form.id === one.id ? 'Open below' : 'Open'}</button>
                  </li>
                ))}
                {waiting.map((one) => (
                  <li key={one.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <span className="font-body text-base text-wood-900">{one.title} <span className="text-wood-700">· named in your registry, not on your site yet</span></span>
                    <button type="button" className="btn btn-outline" disabled={!!busy || form.id === one.id} onClick={() => begin(one)}>{form.id === one.id ? 'Open below' : 'Go on with it'}</button>
                  </li>
                ))}
              </ul>
              {form.id && <button type="button" className="btn btn-ghost mt-3" disabled={!!busy} onClick={() => { setForm(emptyForm()); setDone(''); setError(''); setLooked(false); }}>Begin another work</button>}
            </AdminSection>
          )}

          <AdminSection title="Its name">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="Name">{(id) => (
                <input id={id} className={field} value={form.title} maxLength={120} readOnly={form.nameFixed} onChange={(e) => change({ title: e.target.value })} placeholder="Morning River" />
              )}</Field>
              <Field name="What kind of work it is">{(id) => (
                <select id={id} className={field} value={form.family} disabled={!!form.edits} onChange={(e) => change({ family: e.target.value as AddedFamily })}>
                  {(Object.keys(ADDED_FAMILIES) as AddedFamily[]).map((key) => <option key={key} value={key}>{ADDED_FAMILIES[key].label}</option>)}
                </select>
              )}</Field>
            </div>
            <p className="mt-3 font-body text-sm text-wood-700">
              {form.nameFixed ? 'This is the name in your registry, so it stays as it is. ' : ''}Its number is {number ?? 'not known yet'}. You never need to type it.
            </p>
          </AdminSection>

          <AdminSection title="Photographs" description="The first one is the main picture. Cut it close to the edges of the piece, because rooms on your site hang the picture at the piece's real size.">
            {form.photos.length > 0 && (
              <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3" data-new-photos>
                {form.photos.map((photo, i) => (
                  <li key={photo.id} className="flex flex-col gap-2">
                    <img src={photoSrc(photo, 400)} alt={i === 0 ? 'The main photograph' : `Photograph ${i + 1}`} className="aspect-square w-full border border-wood-200 object-contain" />
                    <div className="flex flex-wrap items-center gap-x-4 font-body text-sm text-wood-800">
                      {i === 0
                        ? <span className="py-2">Main picture</span>
                        : <button type="button" className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => setPhotos([photo, ...form.photos.filter((p) => p !== photo)])}>Make it the main one</button>}
                      <button type="button" className="btn btn-ghost btn-sm" disabled={!!busy} onClick={() => setPhotos(form.photos.filter((p) => p !== photo))}>Take off</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {form.photos.length < ADDED_PHOTOS_MAX && (
              <>
                <button type="button" className="btn btn-outline mt-4" disabled={!!busy} onClick={() => picker.current?.click()}>{form.photos.length ? 'Add another photograph' : 'Choose a photograph'}</button>
                <input ref={picker} type="file" accept="image/*,.heic,.heif" multiple hidden data-new-photo onChange={(e) => { void addPhotos(e.target.files); e.target.value = ''; }} />
              </>
            )}
            {shapeDiffers(form.photos[0], largest) && (
              <p className="mt-3 font-body text-sm text-wood-900" data-shape-differs>
                The main picture has another shape than the size you wrote ({addedSizeLabel(largest!)}, width first). In a room, the edges of the picture would be cut off. Check the width and height, or use a picture cut to the piece.
              </p>
            )}
          </AdminSection>

          <AdminSection title="Size and price" description={square ? 'For a round or square piece, the width is enough. Leave the price empty and your site says "Price on request".' : 'Width first, then height, the way it hangs. Leave the price empty and your site says "Price on request".'}>
            <div className="flex flex-col gap-4">
              {form.sizes.map((row, i) => (
                <div key={row.key} className="grid grid-cols-2 items-end gap-3 sm:grid-cols-[1fr_1fr_1fr_auto]" role="group" aria-label={`Size ${i + 1}`}>
                  <Field name="Width in cm">{(id) => <input id={id} className={field} inputMode="decimal" value={row.width} onChange={(e) => setRow(row.key, { width: e.target.value })} placeholder="58" />}</Field>
                  <Field name="Height in cm">{(id) => <input id={id} className={field} inputMode="decimal" value={row.height} onChange={(e) => setRow(row.key, { height: e.target.value })} placeholder={square ? row.width || '58' : '71'} />}</Field>
                  <Field name="Price in US dollars">{(id) => <input id={id} className={field} inputMode="numeric" value={row.price} onChange={(e) => setRow(row.key, { price: e.target.value })} placeholder="450" />}</Field>
                  {form.sizes.length > 1 && <button type="button" className="btn btn-ghost" onClick={() => change({ sizes: form.sizes.filter((one) => one !== row) })}>Take off</button>}
                </div>
              ))}
            </div>
            {form.sizes.length < ADDED_SIZES_MAX && <button type="button" className="btn btn-outline mt-4" onClick={() => change({ sizes: [...form.sizes, blankRow()] })}>Add another size</button>}
            <fieldset className="mt-6 flex flex-col gap-1 font-body text-base text-wood-900">
              <legend className="mb-1 font-body text-sm text-wood-800">How someone gets it</legend>
              <label className="flex items-center gap-3" style={tall}><input type="radio" name="made" checked={form.made === 'order'} onChange={() => change({ made: 'order' })} />I make it when someone asks for it</label>
              <label className="flex items-center gap-3" style={tall}><input type="radio" name="made" checked={form.made === 'finished'} onChange={() => change({ made: 'finished' })} />It is finished, and I have it</label>
            </fieldset>
          </AdminSection>

          <AdminSection title="About it">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field name="What it is made of">{(id) => <input id={id} className={field} value={form.material} maxLength={200} onChange={(e) => change({ material: e.target.value })} placeholder="Laser Cut Wood, Acrylic" />}</Field>
              <Field name="Year">{(id) => <input id={id} className={field} inputMode="numeric" value={form.year} maxLength={4} onChange={(e) => change({ year: e.target.value })} />}</Field>
              <Field name="Your own words about it, if you have them" className="sm:col-span-2">{(id) => (
                <textarea id={id} className={field} rows={5} value={form.words} maxLength={6000} onChange={(e) => change({ words: e.target.value })} />
              )}</Field>
              <label className="flex items-center gap-3 font-body text-base text-wood-900 sm:col-span-2" style={tall}><input type="checkbox" checked={form.light} onChange={(e) => change({ light: e.target.checked })} />It has lights in it</label>
            </div>
          </AdminSection>

          <AdminSection title={form.shown ? 'On your site' : 'Look at it, then say yes'}>
            {work && form.photos[0] && (
              <div className="mb-6 max-w-[15rem]" data-new-tile>
                <img src={photoSrc(form.photos[0], 900)} alt="" className="aspect-square w-full object-contain" />
                <p className="mt-3 font-body text-base text-wood-900">{work.title}</p>
                <p className="font-body text-sm text-wood-700">
                  {[work.sizes.map(addedSizeLabel).join(' · '), work.sizes.some((s) => s.price !== null) ? work.sizes.filter((s) => s.price !== null).map((s) => formatPrice(s.price!)).join(' · ') : 'Price on request'].filter(Boolean).join(' · ')}
                </p>
              </div>
            )}
            {needs.length > 0 && <p className="mb-4 font-body text-base text-wood-900">Still needed: {needs.join(', ')}.</p>}
            {needs.length === 0 && 'error' in checked && <p className="mb-4 font-body text-base text-wood-900">{wordsFor(new Error(checked.error))}</p>}
            {art && (
              <div className="mb-4 flex flex-wrap gap-3">
                <button type="button" className="btn btn-outline" disabled={!!busy} onClick={() => look(false)}>See its page</button>
                <button type="button" className="btn btn-outline max-md:hidden" disabled={!!busy} onClick={() => look(true)}>See it as on a phone</button>
              </div>
            )}
            {looked && !form.shown && <p className="mb-4 font-body text-sm text-wood-700">Its page opened in another window. Only you can see it there. Come back here to say yes.</p>}
            {error && <AdminAlert tone="error" live>{error}</AdminAlert>}
            {busy && <AdminAlert tone="info" live>{busy}. Keep this page open.</AdminAlert>}
            {done && (
              <AdminAlert tone="success" live>
                {done}
                {form.shown && art && <> <a className="underline underline-offset-4" href={withMount(piecePath(art))}>Open its page</a> or <a className="underline underline-offset-4" href={withMount(`/creations?view=all&q=${encodeURIComponent(art.title)}`)}>see it among your works</a>. Next, you can <a className="underline underline-offset-4" href={withMount(`/admin/piece-story?work=${art.id}`)}>give it its story</a>.</>}
              </AdminAlert>
            )}
            <div className="mt-4 flex flex-wrap gap-3">
              {form.shown ? (
                <>
                  <button type="button" className="btn btn-primary" disabled={!!busy || !art} onClick={() => void save(true, 'Saved. Your site shows it this way within a minute.')}>Save the changes</button>
                  <button type="button" className="btn btn-outline" disabled={!!busy || !work} onClick={() => void save(false, 'It is off your site. Everything you wrote is still here.')}>Take it off my site</button>
                </>
              ) : (
                <>
                  <button type="button" className="btn btn-primary" disabled={!!busy || !art} onClick={() => void save(true, `${form.title.trim()} is among your works.`)}>Show it on my site</button>
                  <button type="button" className="btn btn-outline" disabled={!!busy || !work} onClick={() => void save(false, 'Saved. Only you can see it.')}>Save it for later</button>
                  {form.edits && (throwing
                    ? <button type="button" className="btn btn-ghost" disabled={!!busy} onClick={() => { setThrowing(false); void throwAway(); }}>Yes, throw it away for good</button>
                    : <button type="button" className="btn btn-ghost" disabled={!!busy} onClick={() => setThrowing(true)}>Throw this draft away</button>)}
                </>
              )}
            </div>
            {!form.shown && <p className="mt-3 font-body text-sm text-wood-700">You can change it or take it off again at any time.</p>}
          </AdminSection>
        </>
      )}
    </AdminPage>
  );
};

export default NewWork;
