import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

import { STORIES } from '../../data/generatedStories';
import { FULL_ARCHIVE } from '../../data/mockData';
import { formatDuration } from '../../data/v2/stories';
import type { AddedWork } from '../../utils/addedWorks';
import { imageSrc } from '../../utils/media';
import { piecePath } from '../../utils/pieceSlug';
import {
  SAID_MAX,
  STORY_PREVIEW_KEY,
  STORY_PREVIEW_PARAM,
  STORY_WORDS_MAX,
  cleanPieceStory,
  isEmptyStory,
  recordingPath,
  type PieceStory as KeptStory,
  type PublicPieceStory,
  type RecordingKind,
} from '../../utils/pieceStories';
import { addRecording } from '../../utils/recordings';
import { withMount } from '../../utils/v2/mount';
import { AdminAlert, AdminPage, AdminPageHeader, AdminSection } from './AdminPage';
import { FindByName, type FindOption } from './FindByName';

/**
 * Give a piece its story: Adrian's own words, his voice, a film, or one of his
 * writings (utils/pieceStories.ts). Any of them is enough. He looks at the
 * piece's page with the story on it, says yes, and its page tells it.
 */
const nothing = (id: string): PublicPieceStory => ({ id, words: '', voice: null, film: null, writing: null });
const partsOf = ({ id, words, voice, film, writing }: PublicPieceStory): PublicPieceStory => ({ id, words, voice, film, writing });

const WORDS: Record<string, string> = {
  words_too_long: 'These words are longer than one page can hold. For a story this long, a writing is the better home.',
  recording_too_large: 'That file is larger than 200 MB. Try a shorter one, or save it at a smaller size.',
  not_a_voice: 'That file is not a recording this page can use. A Voice Memo from your iPhone works, or any M4A file.',
  not_a_film: 'That file is not a film this page can use. A film from your iPhone works, or any MP4 file.',
  not_a_recording: 'That file is not a recording this page can use. Choose an M4A file for your voice, or an MP4 for a film.',
  film_iphone_only: 'Many computers cannot play this film, because of the way the phone saved it. On your iPhone, open Settings, Camera, Formats, and choose Most Compatible for new films. For this one, open it in QuickTime on your Mac, choose File, Export As, 1080p, and use that copy.',
  voice_lossless: 'Many computers cannot play this recording, because of the way the phone saved it. On your iPhone, open Settings, Apps, Voice Memos, Audio Quality, and choose Compressed. Then record it again.',
  recording_unreadable: 'That file could not be read to its end. Try saving it again, then choose the new copy.',
  recording_missing: 'The recording did not arrive completely. Take it off and choose it again.',
  recording_not_sent: 'The recording did not arrive. Check your connection and choose it again.',
  changed_elsewhere: 'This story was changed in another window. Reload this page to see the newest version. Copy your words first if you want to keep them.',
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

const field = 'border border-wood-300 bg-transparent px-3 py-2 font-body text-base text-wood-900 w-full';
const small = 'font-body text-sm text-wood-700';

const RECORDINGS: Record<RecordingKind, { title: string; description: string; accept: string; choose: string; other: string }> = {
  voice: {
    title: 'In your voice', accept: 'audio/mp4,audio/x-m4a,.m4a', choose: 'Choose a recording', other: 'Choose another recording',
    description: 'Talk about the piece in Voice Memos on your iPhone. Tap the recording, then Share, then Save to Files. Choose it here.',
  },
  film: {
    title: 'A film', accept: 'video/mp4,video/quicktime,.mp4,.mov', choose: 'Choose a film', other: 'Choose another film',
    description: 'From your phone or computer, up to 200 MB. It plays only when someone taps it.',
  },
};

const PieceStory: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const id = (params.get('work') ?? '').toUpperCase();
  const [stories, setStories] = useState<KeptStory[] | null>(null);
  const [added, setAdded] = useState<AddedWork[]>([]);
  const [story, setStory] = useState<PublicPieceStory>(nothing(''));
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  /** Which recording the error is about, so it is said beside that button. */
  const [failed, setFailed] = useState<RecordingKind | null>(null);
  const [done, setDone] = useState('');
  const [looked, setLooked] = useState(false);
  const pickId = useId();
  const wordsId = useId();
  const writingId = useId();
  const pickers = { voice: useRef<HTMLInputElement>(null), film: useRef<HTMLInputElement>(null) };

  useEffect(() => {
    void Promise.all([call('/api/admin/piece-stories'), call('/api/admin/added-works')])
      .then(([kept, works]) => { setAdded(works.works ?? []); setStories(kept.stories ?? []); })
      .catch((caught) => setError(caught instanceof Error && caught.message === 'unauthorized' ? WORDS.unauthorized : 'The stories could not be read. Reload this page to try again.'));
  }, []);

  const art = FULL_ARCHIVE.find((one) => one.id === id) ?? null;
  const later = art ? null : added.find((one) => one.id === id) ?? null;
  const title = art?.title ?? later?.title ?? '';
  const kept = stories?.find((one) => one.id === id) ?? null;

  // Opening another work, or its story arriving, begins from what is kept. Saving sets both, so nothing is lost then.
  const loaded = stories !== null;
  useEffect(() => {
    if (!loaded) return;
    setStory(kept ? partsOf(kept) : nothing(id));
    setError('');
    setDone('');
    setLooked(false);
  }, [id, loaded]); // eslint-disable-line react-hooks/exhaustive-deps

  const changed = loaded && JSON.stringify(story) !== JSON.stringify(kept ? partsOf(kept) : nothing(id));
  useEffect(() => {
    if (!changed) return undefined;
    const ask = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', ask);
    return () => window.removeEventListener('beforeunload', ask);
  }, [changed]);

  const options: FindOption[] = useMemo(() => [
    ...FULL_ARCHIVE.map((one) => ({ value: one.id, title: one.title, note: one.series ?? one.category })),
    ...added.filter((one) => !FULL_ARCHIVE.some((other) => other.id === one.id)).map((one) => ({ value: one.id, title: one.title, note: 'saved, not on your site yet' })),
  ], [added]);
  const nameOf = (one: string) => options.find((option) => option.value === one)?.title ?? one;

  const change = (part: Partial<PublicPieceStory>) => { setStory((now) => ({ ...now, ...part })); setDone(''); setLooked(false); };

  const add = async (kind: RecordingKind, files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const adding = kind === 'voice' ? 'Adding the recording' : 'Adding the film';
    setBusy(adding);
    setError('');
    setFailed(null);
    try {
      const recording = await addRecording(file, kind, (share) => setBusy(`${adding}, ${Math.round(share * 100)}% there`));
      change({ [kind]: recording });
    } catch (caught) {
      setFailed(kind);
      setError(wordsFor(caught));
    } finally {
      setBusy('');
    }
  };

  const save = useCallback(async (shown: boolean, said: string) => {
    setFailed(null);
    const checked = cleanPieceStory(story);
    if ('error' in checked) { setError(wordsFor(new Error(checked.error))); return; }
    setBusy(shown ? 'Putting the story on its page' : 'Saving');
    setError('');
    setDone('');
    try {
      const data = await call('/api/admin/piece-stories', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ story: checked.value, shown, edits: kept?.updatedAt ?? null }),
      });
      const now = data.story as KeptStory;
      setStories((all) => [...(all ?? []).filter((one) => one.id !== now.id), now]);
      setStory(partsOf(now));
      setDone(said);
      void fetch(`/api/piece-stories?work=${id}`, { cache: 'reload' }).catch(() => undefined);
    } catch (caught) {
      setError(wordsFor(caught));
    } finally {
      setBusy('');
    }
  }, [story, kept, id]);

  /** The real page, with this story on it, in this browser only. */
  const look = (phone: boolean) => {
    if (!art) return;
    try {
      window.localStorage.setItem(STORY_PREVIEW_KEY, JSON.stringify(story));
    } catch {
      setError('This browser would not keep the story for a moment, so its page cannot be tried here.');
      return;
    }
    setLooked(true);
    window.open(withMount(`${piecePath(art)}?${STORY_PREVIEW_PARAM}=${id}`), phone ? 'work-on-a-phone' : 'work-page', phone ? 'width=390,height=844' : undefined);
  };

  const empty = isEmptyStory({ ...story, words: story.words.trim() });
  const told = (stories ?? []).filter((one) => !isEmptyStory(one) && one.id !== id);

  return (
    <AdminPage width="medium">
      <AdminPageHeader
        eyebrow="Artwork"
        title={title ? `The story of ${title}` : 'Give a piece its story'}
        description="In your own words, in your voice, on film, or in one of your writings. One of them is enough. When you say yes, the piece's own page tells it."
      />
      {error && !loaded && <AdminAlert tone="error" live>{error}</AdminAlert>}

      {loaded && (
        <>
          <AdminSection title="Which piece">
            <label htmlFor={pickId} className="mb-1 block font-body text-sm text-wood-800">Begin typing its name</label>
            <FindByName
              key={id}
              id={pickId}
              className={field}
              options={options}
              value={id}
              placeholder="Metamorphosis"
              onChange={(value) => { if (options.some((one) => one.value === value) && (!changed || window.confirm('Leave this story without saving it?'))) setParams({ work: value }); }}
            />
            {told.length > 0 && (
              <ul className="mt-6 divide-y divide-wood-200 border-y border-wood-200" data-told-stories>
                {told.map((one) => (
                  <li key={one.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <span className="font-body text-base text-wood-900">{nameOf(one.id)} <span className="text-wood-700">· {one.shown ? 'its page tells its story' : 'saved, only you can see it'}</span></span>
                    <Link className="btn btn-outline" to={`/admin/piece-story?work=${one.id}`}>Open</Link>
                  </li>
                ))}
              </ul>
            )}
          </AdminSection>

          {title && (
            <>
              <AdminSection title="In your own words" description="Write it the way you would tell it to someone standing in front of the piece. An empty line begins a new paragraph.">
                {art && <img src={imageSrc(art.coverImage, { w: 400 })} alt="" className="mb-4 h-40 w-auto object-contain" />}
                <label htmlFor={wordsId} className="sr-only">The story in your own words</label>
                <textarea id={wordsId} className={field} rows={10} value={story.words} maxLength={STORY_WORDS_MAX} onChange={(e) => change({ words: e.target.value })} />
                {art && (art.longDescription || art.description) && (
                  <details className="mt-3">
                    <summary className={`${small} cursor-pointer`}>What its page already says. It stays there, under your story.</summary>
                    <p className="mt-2 whitespace-pre-line font-body text-base text-wood-800">{art.longDescription || art.description}</p>
                  </details>
                )}
              </AdminSection>

              {(['voice', 'film'] as const).map((kind) => {
                const one = story[kind];
                const about = RECORDINGS[kind];
                return (
                  <AdminSection key={kind} title={about.title} description={about.description}>
                    <input ref={pickers[kind]} type="file" accept={about.accept} className="hidden" data-pick={kind} onChange={(e) => { void add(kind, e.target.files); e.target.value = ''; }} />
                    {one && (
                      <div className="mb-4 flex flex-col gap-3">
                        {kind === 'voice'
                          ? <audio controls preload="none" className="w-full" src={withMount(recordingPath(kind, one.id))} />
                          : <video controls preload="metadata" playsInline className="max-h-96 w-full" src={withMount(recordingPath(kind, one.id))} />}
                        <p className={small}>{formatDuration(one.seconds)} long</p>
                        <label className="flex flex-col gap-1 font-body text-sm text-wood-800" htmlFor={`${wordsId}-${kind}`}>What is said in it, for people who cannot hear it. You can leave this empty.</label>
                        <textarea id={`${wordsId}-${kind}`} className={field} rows={4} value={one.said} maxLength={SAID_MAX} onChange={(e) => change({ [kind]: { ...one, said: e.target.value } })} />
                      </div>
                    )}
                    <div className="flex flex-wrap gap-3">
                      <button type="button" className="btn btn-outline" disabled={!!busy} onClick={() => pickers[kind].current?.click()}>{one ? about.other : about.choose}</button>
                      {one && <button type="button" className="btn btn-ghost" disabled={!!busy} onClick={() => change({ [kind]: null })}>Take it off</button>}
                    </div>
                    {busy.startsWith(kind === 'voice' ? 'Adding the recording' : 'Adding the film') && <AdminAlert tone="info" live>{busy}. Keep this page open.</AdminAlert>}
                    {failed === kind && <AdminAlert tone="error" live>{error}</AdminAlert>}
                  </AdminSection>
                );
              })}

              <AdminSection title="One of your writings" description="If you have already written about this piece, its page can lead there.">
                <label htmlFor={writingId} className="sr-only">A writing that speaks of this piece</label>
                <select id={writingId} className={field} value={story.writing ?? ''} onChange={(e) => change({ writing: e.target.value || null })}>
                  <option value="">None</option>
                  {STORIES.map((one) => <option key={one.slug} value={one.slug}>{one.title}</option>)}
                </select>
              </AdminSection>

              <AdminSection title={kept?.shown ? 'On its page' : 'Look at it, then say yes'}>
                {empty && !kept && <p className="mb-4 font-body text-base text-wood-900">Give it words, a recording, a film or a writing first.</p>}
                {!art && <p className="mb-4 font-body text-base text-wood-900">This piece is not on your site yet. Save its story here, and it will be told when you show the piece. <Link className="underline underline-offset-4" to={`/admin/new-work?work=${id}`}>Go on with the piece</Link></p>}
                {art && !empty && (
                  <div className="mb-4 flex flex-wrap gap-3">
                    <button type="button" className="btn btn-outline" disabled={!!busy} onClick={() => look(false)}>See its page</button>
                    <button type="button" className="btn btn-outline max-md:hidden" disabled={!!busy} onClick={() => look(true)}>See it as on a phone</button>
                  </div>
                )}
                {looked && <p className={`mb-4 ${small}`}>Its page opened in another window, with this story on it. Only you can see it there. Come back here to say yes.</p>}
                {error && !failed && <AdminAlert tone="error" live>{error}</AdminAlert>}
                {busy && !busy.startsWith('Adding') && <AdminAlert tone="info" live>{busy}. Keep this page open.</AdminAlert>}
                {done && (
                  <AdminAlert tone="success" live>
                    {done}{kept?.shown && art && <> <a className="underline underline-offset-4" href={withMount(piecePath(art))}>Open its page</a>.</>}
                  </AdminAlert>
                )}
                <div className="mt-4 flex flex-wrap gap-3">
                  {kept?.shown ? (
                    <>
                      <button type="button" className="btn btn-primary" disabled={!!busy || empty || !changed} onClick={() => void save(true, 'Saved. Its page tells it this way within a minute.')}>Save the changes</button>
                      <button type="button" className="btn btn-outline" disabled={!!busy} onClick={() => void save(false, 'The story is off its page. Everything is still here.')}>Take it off its page</button>
                    </>
                  ) : (
                    <>
                      <button type="button" className="btn btn-primary" disabled={!!busy || empty} onClick={() => void save(true, art ? 'Its page tells its story now.' : 'Saved. It will be told when you show the piece.')}>{art ? 'Tell it on its page' : 'Tell it when the piece is shown'}</button>
                      <button type="button" className="btn btn-outline" disabled={!!busy || !changed} onClick={() => void save(false, 'Saved. Only you can see it.')}>Save it for later</button>
                    </>
                  )}
                </div>
                <p className={`mt-3 ${small}`}>You can change it or take it off again at any time.</p>
              </AdminSection>
            </>
          )}
        </>
      )}
    </AdminPage>
  );
};

export default PieceStory;
