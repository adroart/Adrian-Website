import { withMount } from '../../../utils/v2/mount';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { useMetaTags } from '../../../hooks/useMetaTags';
import { COPY, PLACEHOLDERS } from '../copy';
import { CollectorStyles } from '../styles';
import { C, F } from '../tokens';
import { Body, Brass, Eyebrow, Ground, Head, Note, TLink } from '../ui';
import { WALK, WalkScreen, type Screen } from '../walk';
import { LASTING_LINE } from '../../../data/v2/lastingLine';
import { DOOR_COPY as T } from '../../v2/door/copy';
import {
  addPhotos, canSend, doorGap, DOOR_PHOTO_MAX, EMPTY_ANSWERS, sendDoor, shrinkPhoto,
  type DoorAnswers, type DoorGap,
} from '../../v2/door/doorFlow';

/* Every door word is unwritten copy: mark it on screen like the collector
   house marks its own placeholders, so none reaches Adrian looking finished. */
for (const value of Object.values(T)) if (typeof value === 'string') PLACEHOLDERS.add(value);

const G = COPY.gathering;

/**
 * The door for a piece that lives with someone, bought long ago, perhaps never
 * on file (canon/why/totality.md 8.3, ticket G3; Adrian, 16 December: "They'll
 * have to put their own piece into there and it will guide them through the
 * onboarding process").
 *
 * It is the collector house, step by step, the way a registration walks: the
 * four screens in Adrian's locked words first (why this matters), then their
 * piece in their own photographs and words, where it lives (locked words), and
 * where Adrian can write back. It registers nothing by itself. Adrian welcomes
 * the piece from the studio (/admin/door); his letter carries the personal
 * link, and that link registers it in their name and lights it on the grid,
 * the same way every invitation does.
 */

type Key =
  | 'pull' | 'grid' | 'love' | 'carries'
  | 'photos' | 'piece' | 'came' | 'lives' | 'story' | 'you' | 'review' | 'sent';

/** field labels double as answer keys, as in the collector walk */
const FIELD_TO_ANSWER: Record<string, keyof DoorAnswers> = {
  [T.fieldTitle]: 'pieceTitle',
  [T.fieldSize]: 'pieceSize',
  [T.fieldWhen]: 'cameWhen',
  [T.fieldWhere]: 'cameWhere',
  [G.fieldCity]: 'livesCity',
  story: 'story',
  [T.fieldName]: 'name',
  [T.fieldEmail]: 'email',
};

/** The door's own screens, in the collector walk's shape. */
export const DOOR_SCREENS: Record<Exclude<Key, 'photos' | 'review' | 'sent'>, Screen> = {
  pull: { ...WALK.pull, caption: 'The door · one of four' },
  grid: { ...WALK.grid, caption: 'The door · two of four' },
  love: { ...WALK.love, caption: 'The door · three of four' },
  carries: { ...WALK.carries, to: 'photos', caption: 'The door · four of four' },
  piece: {
    head: T.pieceHead,
    body: T.pieceBody,
    eyebrow: T.eyebrow,
    fields: [[T.fieldTitle], [T.fieldSize]],
    hints: { [T.fieldTitle]: T.hintTitle, [T.fieldSize]: T.hintSize },
    back: 'photos',
    pill: T.next,
    to: 'came',
    light: 'e',
    caption: 'The door · what they call it',
  },
  came: {
    head: T.cameHead,
    body: T.cameBody,
    eyebrow: T.eyebrow,
    fields: [[T.fieldWhen], [T.fieldWhere]],
    hints: { [T.fieldWhen]: T.hintWhen, [T.fieldWhere]: T.hintWhere },
    back: 'piece',
    pill: T.next,
    to: 'lives',
    light: 'k',
    caption: 'The door · how it came',
  },
  lives: {
    head: G.livesHead,
    body: G.livesBody,
    eyebrow: T.eyebrow,
    fields: [[G.fieldCity]],
    hints: { [G.fieldCity]: G.hintCity },
    note: G.livesNote,
    back: 'came',
    pill: T.next,
    to: 'story',
    light: 'l',
    caption: 'The door · where it lives (locked words)',
  },
  story: {
    head: T.storyHead,
    body: T.storyBody,
    eyebrow: T.eyebrow,
    area: ['story', T.storyHint],
    back: 'lives',
    pill: T.next,
    to: 'you',
    light: 'i',
    caption: 'The door · its story',
  },
  you: {
    head: T.youHead,
    body: T.youBody,
    eyebrow: T.eyebrow,
    fields: [[T.fieldName], [T.fieldEmail]],
    hints: { [T.fieldEmail]: T.hintEmail },
    fieldMeta: {
      [T.fieldName]: { autoComplete: 'name' },
      [T.fieldEmail]: { type: 'email', autoComplete: 'email' },
    },
    back: 'story',
    pill: T.next,
    to: 'review',
    light: 'j',
    caption: 'The door · where to write back',
  },
};

const GAP_WORDS: Record<Exclude<DoorGap, null>, [string, Key]> = {
  piece: [T.needPiece, 'photos'],
  name: [T.needName, 'you'],
  email: [T.needEmail, 'you'],
  photo_too_large: [T.photosTooLarge, 'photos'],
  too_many_photos: [T.photosTooLarge, 'photos'],
};

const quietButton: React.CSSProperties = {
  background: 'none', border: 0, cursor: 'pointer', fontFamily: F.body, fontSize: 'var(--text-caption)', color: C.inkQuiet, padding: 0,
};

const TopLine: React.FC<{ onBack?: () => void }> = ({ onBack }) => (
  <div style={{ position: 'relative', flex: 'none', display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 14, minHeight: 18 }}>
    <Eyebrow size={10.5}>{T.eyebrow}</Eyebrow>
    {onBack && <button type="button" onClick={onBack} style={quietButton}>{T.back}</button>}
  </div>
);

/** Their photographs: the piece shown by the people who live with it. */
const PhotosScreen: React.FC<{
  photos: File[];
  onPhotos: (next: File[]) => void;
  onBack: () => void;
  onNext: () => void;
}> = ({ photos, onPhotos, onBack, onNext }) => {
  const input = useRef<HTMLInputElement>(null);
  const urls = useMemo(() => photos.map((p) => URL.createObjectURL(p)), [photos]);
  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);
  const [busy, setBusy] = useState(false);

  const take = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    setBusy(true);
    const shrunk = await Promise.all(Array.from(list).slice(0, DOOR_PHOTO_MAX).map(shrinkPhoto));
    onPhotos(addPhotos(photos, shrunk));
    setBusy(false);
    if (input.current) input.current.value = '';
  };

  return (
    <Ground light="c" wash pad="34px 30px 30px">
      <TopLine onBack={onBack} />
      <div style={{ position: 'relative', flex: 'none', marginTop: 14 }}>
        <Head size={34}>{T.photosHead}</Head>
        <Body top={14}>{T.photosBody}</Body>
      </div>
      <div
        data-door-photos
        style={{ position: 'relative', flex: 'none', marginTop: 24, display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}
      >
        {urls.map((url, i) => (
          <figure key={url} style={{ margin: 0, position: 'relative', aspectRatio: '4 / 5', overflow: 'hidden', border: `1px solid ${C.hairStrong}`, borderRadius: 4 }}>
            <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            <button
              type="button"
              onClick={() => onPhotos(photos.filter((_, j) => j !== i))}
              style={{ ...quietButton, position: 'absolute', right: 8, bottom: 8, fontSize: 'var(--text-label-lg)', color: C.ink, background: `${C.void}9e`, padding: '4px 9px', borderRadius: 999 }}
            >
              {T.photosRemove}
            </button>
          </figure>
        ))}
        {photos.length < DOOR_PHOTO_MAX && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={busy}
            style={{
              aspectRatio: '4 / 5', border: `1px dashed ${C.inkGhost}`, borderRadius: 4, background: 'none', cursor: 'pointer',
              fontFamily: F.body, fontSize: 'var(--text-meta)', color: C.inkBody, gridColumn: photos.length === 0 ? '1 / -1' : undefined,
              ...(photos.length === 0 ? { aspectRatio: '16 / 10' } : {}),
            }}
          >
            {busy ? '…' : photos.length ? T.photosAddMore : T.photosAdd}
          </button>
        )}
        <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => void take(e.target.files)} />
      </div>
      <div style={{ position: 'relative', flex: 1, minHeight: 0 }} />
      <div style={{ position: 'relative', flex: 'none', paddingTop: 18, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16 }}>
        {photos.length === 0 ? <TLink onClick={onNext}>{T.later}</TLink> : <span />}
        <Brass onClick={onNext}>{T.next}</Brass>
      </div>
    </Ground>
  );
};

const ReviewRow: React.FC<{ label: string; value: string; onEdit: () => void }> = ({ label, value, onEdit }) => (
  <button
    type="button"
    onClick={onEdit}
    style={{ display: 'flex', justifyContent: 'space-between', gap: 14, width: '100%', textAlign: 'left', background: 'none', border: 0, borderBottom: `1px solid ${C.hairStrong}`, padding: '10px 0', cursor: 'pointer' }}
  >
    <span style={{ fontFamily: F.label, fontSize: 'var(--text-label)', letterSpacing: '.14em', textTransform: 'uppercase', color: C.inkQuiet, flex: 'none' }}>{label}</span>
    <span style={{ fontFamily: F.body, fontSize: 'var(--text-meta)', color: value ? C.ink : C.inkQuiet, textAlign: 'right', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{value || T.reviewNone}</span>
  </button>
);

const ReviewScreen: React.FC<{
  answers: DoorAnswers;
  state: 'asking' | 'sending' | 'failed' | 'too_large';
  onGo: (key: Key) => void;
  onSend: () => void;
  onShow: (show: boolean) => void;
}> = ({ answers: a, state, onGo, onSend, onShow }) => {
  const gap = doorGap(a);
  const [gapWords, gapKey] = gap ? GAP_WORDS[gap] : [null, null];
  return (
    <Ground light="o" wash pad="34px 30px 30px">
      <TopLine onBack={() => onGo('you')} />
      <div style={{ position: 'relative', flex: 'none', marginTop: 14 }}>
        <Head size={30}>{T.reviewHead}</Head>
      </div>
      <div style={{ position: 'relative', flex: 'none', marginTop: 16 }} data-door-review>
        <ReviewRow label={T.reviewPhotos} value={a.photos.length ? String(a.photos.length) : ''} onEdit={() => onGo('photos')} />
        <ReviewRow label={T.fieldTitle} value={a.pieceTitle} onEdit={() => onGo('piece')} />
        <ReviewRow label={T.fieldWhen} value={[a.cameWhen, a.cameWhere].filter(Boolean).join(' · ')} onEdit={() => onGo('came')} />
        <ReviewRow label={G.fieldCity} value={a.livesCity} onEdit={() => onGo('lives')} />
        <ReviewRow label={T.fieldName} value={a.name} onEdit={() => onGo('you')} />
        <ReviewRow label={T.fieldEmail} value={a.email} onEdit={() => onGo('you')} />
      </div>
      <label data-door-show style={{ position: 'relative', flex: 'none', marginTop: 16, display: 'flex', gap: 12, alignItems: 'flex-start', cursor: 'pointer', fontFamily: F.body, fontSize: 'var(--text-meta)', color: C.ink, lineHeight: 1.5 }}>
        <input type="checkbox" checked={a.show} onChange={(e) => onShow(e.target.checked)} style={{ width: 20, height: 20, flex: 'none', marginTop: 1 }} />
        <span>{T.show}</span>
      </label>
      <Note top={8}>{a.show ? LASTING_LINE : T.showNot}</Note>
      <Note top={12}>{T.reviewBody}</Note>
      {gapWords && gapKey && (
        <div style={{ position: 'relative', flex: 'none', paddingTop: 10 }}>
          <TLink onClick={() => onGo(gapKey)}>{gapWords}</TLink>
        </div>
      )}
      {(state === 'failed' || state === 'too_large') && (
        <Note top={10}>{state === 'too_large' ? T.photosTooLarge : T.failed}</Note>
      )}
      <div style={{ position: 'relative', flex: 1, minHeight: 0 }} />
      <div style={{ position: 'relative', flex: 'none', paddingTop: 18, display: 'flex', justifyContent: 'flex-end' }}>
        {!gap && <Brass onClick={state === 'sending' ? undefined : onSend}>{state === 'sending' ? T.sending : T.send}</Brass>}
      </div>
    </Ground>
  );
};

const SentScreen: React.FC = () => (
  <Ground light="b" pad="34px 30px 30px">
    <div style={{ position: 'relative', flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }} data-door-sent>
      <Head size={34}>{T.sentHead}</Head>
      <Body top={16}>{T.sentBody}</Body>
    </div>
    <div style={{ position: 'relative', flex: 'none', paddingTop: 18, display: 'flex', justifyContent: 'space-between', gap: 16 }}>
      <TLink onClick={() => { window.location.href = withMount('/'); }}>{T.sentReturn}</TLink>
      <TLink onClick={() => { window.location.href = withMount('/atlas'); }}>{T.sentAtlas}</TLink>
    </div>
  </Ground>
);

/** The walk itself, framed like a phone; the visitor-facing door at /door. */
export const DoorWalk: React.FC<{ initialArtworkId?: string; start?: Key; marks?: boolean }> = ({
  initialArtworkId = '', start = 'pull', marks = false,
}) => {
  const [key, setKey] = useState<Key>(start);
  const [answers, setAnswers] = useState<DoorAnswers>({ ...EMPTY_ANSWERS, artworkId: initialArtworkId });
  const [state, setState] = useState<'asking' | 'sending' | 'failed' | 'too_large'>('asking');

  const values = useMemo(() => {
    const out: Record<string, string> = {};
    for (const [label, field] of Object.entries(FIELD_TO_ANSWER)) out[label] = String(answers[field] ?? '');
    return out;
  }, [answers]);

  const onType = (label: string, value: string) => {
    const field = FIELD_TO_ANSWER[label];
    if (field) setAnswers((a) => ({ ...a, [field]: value }));
  };

  const go = (next: string) => setKey(next as Key);

  const send = async () => {
    if (!canSend(answers)) return;
    setState('sending');
    const result = await sendDoor(answers);
    if (result === 'sent') setKey('sent');
    else setState(result);
  };

  let screen: React.ReactNode;
  if (key === 'photos') {
    screen = <PhotosScreen photos={answers.photos} onPhotos={(photos) => setAnswers((a) => ({ ...a, photos }))} onBack={() => go('carries')} onNext={() => go('piece')} />;
  } else if (key === 'review') {
    screen = <ReviewScreen answers={answers} state={state} onGo={go} onSend={() => void send()} onShow={(show) => setAnswers((a) => ({ ...a, show }))} />;
  } else if (key === 'sent') {
    screen = <SentScreen />;
  } else {
    screen = <WalkScreen screen={DOOR_SCREENS[key]} onGo={go} values={values} onType={onType} />;
  }

  return (
    <div
      className="collector-root"
      data-marks={marks ? '1' : '0'}
      data-door-step={key}
      style={{ background: C.void, minHeight: '100dvh', display: 'flex', justifyContent: 'center' }}
    >
      <CollectorStyles />
      <div style={{ position: 'relative', width: '100%', maxWidth: 430, height: '100dvh', background: C.ground, overflow: 'hidden' }}>
        {screen}
        {/* the field a person never fills; a form-filling robot does */}
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden
          value={answers.website}
          onChange={(e) => setAnswers((a) => ({ ...a, website: e.target.value }))}
          style={{ position: 'absolute', left: -9999, width: 1, height: 1, opacity: 0 }}
        />
      </div>
    </div>
  );
};

const DoorPage: React.FC = () => {
  const [params] = useSearchParams();
  const preset = FULL_ARCHIVE.find((a) => a.id === params.get('piece'));
  const startParam = params.get('step') as Key | null;
  useMetaTags({ title: T.invite, description: T.sentBody });
  return (
    <DoorWalk
      initialArtworkId={preset?.id ?? ''}
      start={startParam && (startParam in DOOR_SCREENS || ['photos', 'review'].includes(startParam)) ? startParam : 'pull'}
      marks={params.get('marks') === '1'}
    />
  );
};

export default DoorPage;
