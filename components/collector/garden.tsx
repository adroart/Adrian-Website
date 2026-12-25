/**
 * The garden: Add to your piece.
 *
 * The garden does not live in onboarding. It lives on the piece page, always,
 * from the day of registration onward: fill one now, five next month, the rest
 * across years. Nothing is required and nothing expires.
 *
 * Three surfaces since 19 December 2026. Adrian: "The process of feeding your
 * piece is like Hinge where you can have multiple choices of questions of
 * what you want to fill... you click something and it lets you fill that
 * aspect in" (9 August 2026), and "You can pick your questions" (18 July).
 *   deck   — the dream first (it leads the piece's page, G16), then every
 *            question as a card under his three times, each answered one
 *            carrying its first lines, and a card to ask your own. Replaces
 *            the one-at-a-time "ask" and the numbered index.
 *   write  — the page the garden hands you to: one question, a plain rule, and
 *            the one real decision under it. Place it here commits NOTHING.
 *   review — gardenReview.tsx: the words read back whole, the tier restated,
 *            the warning and the honesty, and the one press that actually
 *            places. The seal's second press lives there too.
 *
 * The card-stack arrangement (14b in the design file) predates these two and is
 * marked superseded there. It is not built.
 *
 * Sharing is the DEFAULT and the control is how you withhold, per the settled
 * privacy model: the piece shines, the person opts in. So the control is never
 * a permission request.
 *
 * The one real decision under the field is the THREE-TIER control (§6 "Three
 * tiers, and what outlives you"; drawn in collector-primitives.html ~2536-2610):
 * Let it shine · Keep it with the piece · Seal it, stacked, with the heirs'
 * sub-choice under Keep and hidden entirely under Seal. It replaced the two-way
 * capsule on 2026-08-20; the capsule's strings stay exported in copy.ts but
 * nothing here reads them any more.
 *
 * OPEN, and Adrian's: the questions themselves. The eight in `copy.ts` show the
 * intended shape and are marked as placeholders.
 */

import React, { useState } from 'react';
import { C, F, small } from './tokens';
import { COPY, PLACEHOLDERS } from './copy';
import { Area, Brass, Eyebrow, Field, Flag, Ground, Note, Plus, RoomBody, RoomHead, TLink } from './ui';
import { GlowDot } from './glowDot';
import { dayOf } from '../../utils/yourWords';
import { GardenReview, answersQuestion, type GardenDraft } from './gardenReview';
import type { GardenLive } from './live';
import type { DreamTier } from './api';
import { LASTING_LINE } from '../../data/v2/lastingLine';
import { DREAM_PROMPT, GARDEN_TIMES, OWN_QUESTION_MAX, askedGardenQuestions } from '../../utils/gardenQuestions';

/**
 * The §7 reminder where the name will shine: when the placing would shine and
 * the person's name is set to show, this small line sits under the two footer
 * buttons. Drafted, not Adrian's — registered as a placeholder so it can never
 * reach him disguised as finished copy. T2b: hoist into copy.ts's garden table.
 */
const NAME_WILL_SHINE =
  'Your name is set to shine with this one. What shows holds the switch.';
PLACEHOLDERS.add(NAME_WILL_SHINE);

/**
 * The demo caretaker's name lamp: lit, so the reminder is reviewable in the
 * walkthrough. Wired, the lamp state lives in wired.tsx and no wire reaches
 * the garden yet, so the reminder stays dark there until `nameShines` is
 * threaded through the props.
 */
const DEMO_NAME_SHINES = true;

type View = 'deck' | 'write' | 'review';

/** The slot of the caretaker's own question; 0 is the dream, 1 onward the asked questions. */
export const OWN_SLOT = -1;

/** What a slot asks, and how to answer it. */
export function slotQuestion(slot: number): { text: string; guide: string } {
  if (slot === OWN_SLOT) return { text: COPY.garden.own, guide: COPY.garden.ownNote };
  if (slot === 0) return { text: COPY.garden.questions[0], guide: DREAM_PROMPT.guide };
  const question = askedGardenQuestions()[slot - 1];
  return { text: COPY.garden.questions[slot] ?? question?.text ?? '', guide: question?.guide ?? COPY.garden.frames[1] };
}

/** what the piece already holds, for the shell */
const PLACED: (string | null)[] = COPY.garden.questions.map((_, slot) => ([
  'That this house stays a place people arrive at unannounced.',
  'I saw it in the hallway of a house I was leaving…',
  'The year we moved across the water, with nothing but two bags…',
] as (string | null)[])[slot] ?? null);

/**
 * The wired index: the piece's real dream state, projected onto the question
 * slots. The dreams contract holds ONE current dream per piece, so the first
 * slot carries it and the rest read as waiting. Loading and failure are both
 * quiet: nothing answered yet is a true statement in either.
 */
function livePlaced(live: GardenLive): (string | null)[] {
  const placed: (string | null)[] = COPY.garden.questions.map(() => null);
  if (live.dreams.status === 'ready' && live.dreams.data?.current) {
    placed[0] = live.dreams.data.current.body;
  }
  /* the garden's many answers (migration 056): slot N carries the newest
     answer to the Nth asked question. Sealed words are the writer's alone
     and are listed only to them; the server never sends them to anyone else. */
  if (live.answers?.status === 'ready' && live.answers.data) {
    const keys = askedGardenQuestions().map((question) => question.key);
    for (const answer of live.answers.data.answers) {
      const slot = keys.indexOf(answer.questionKey) + 1;
      if (slot > 0) placed[slot] = answer.body;
    }
  }
  return placed;
}


/**
 * Where each slot's words went: shine, keep or seal, or null while it waits.
 * His three states per question (wording record §6, 10 August 2026):
 * waiting, answered, and answered-and-shining. None of them is a failure.
 */
export function gardenTiers(live: GardenLive | undefined, liveEmpty = false): (DreamTier | null)[] {
  const tiers: (DreamTier | null)[] = COPY.garden.questions.map(() => null);
  if (!live) {
    if (liveEmpty) return tiers;
    return COPY.garden.questions.map((_, slot) => (['shine', 'shine', 'keep'] as DreamTier[])[slot] ?? null);
  }
  /* the dream: placing it is showing it (G16) */
  if (live.dreams.status === 'ready' && live.dreams.data?.current) tiers[0] = 'shine';
  if (live.answers?.status === 'ready' && live.answers.data) {
    const keys = askedGardenQuestions().map((question) => question.key);
    for (const answer of live.answers.data.answers) {
      const slot = keys.indexOf(answer.questionKey) + 1;
      if (slot > 0) tiers[slot] = answer.tier;
    }
  }
  return tiers;
}

/**
 * The garden's own light: "the more you fill out, the brighter" (Adrian,
 * 18 July and 9 August 2026). Warmth rises with each distinct question
 * answered, soft-capped so it never reads as a score and nobody is behind.
 */
export function gardenWarmth(answered: number): number {
  return 0.18 + 0.82 * (1 - Math.exp(-Math.max(0, answered) / 4));
}

/** Resolve index rows without allowing a real, empty surface to borrow the
 * walkthrough's sample answers. Exported so this privacy boundary stays
 * directly testable without mounting the animated room. */
export function gardenPlaced(live: GardenLive | undefined, liveEmpty = false): (string | null)[] {
  if (live) return livePlaced(live);
  return liveEmpty ? COPY.garden.questions.map(() => null) : PLACED;
}

export const Garden: React.FC<{
  onWalk?: (key: string) => void;
  onClose?: () => void;
  /** wired: the real dream state and the place call. Absent, demo unchanged. */
  live?: GardenLive;
  /** Explicit live surface with no garden access/content. This is distinct
   *  from omitting `live` in the standalone design preview, which deliberately
   *  keeps the sample answers below. */
  liveEmpty?: boolean;
  /** whether the caretaker's name lamp is lit, for the write screen's §7
   *  reminder. Absent, the demo flag answers; wired callers thread it in
   *  once a wire from the lamps exists. */
  nameShines?: boolean;
}> = ({ onClose, live, liveEmpty = false, nameShines }) => {
  const [view, setView] = useState<View>('deck');
  const [which, setWhich] = useState(0);
  /** the words in flight between write and review; the review page commits,
   *  and going back hands every choice to the write screen intact */
  const [draft, setDraft] = useState<GardenDraft | null>(null);
  /** the slot just placed, so the deck can show it landing */
  const [landed, setLanded] = useState<number | null>(null);
  /* Access can disappear while an async publish/refetch or account remount is
   * in flight. Never leave a now-live-empty surface inside the demo-capable
   * write/review branches. */
  const safeView: View = liveEmpty && (view === 'write' || view === 'review') ? 'deck' : view;

  const open = (slot: number) => {
    if (liveEmpty) return;
    setWhich(slot);
    setDraft(null);
    setLanded(null);
    setView('write');
  };

  if (safeView === 'review' && draft) {
    return (
      <GardenReview
        question={which === OWN_SLOT ? draft.ownQuestion ?? COPY.garden.own : slotQuestion(which).text}
        questionIndex={which}
        draft={draft}
        live={live}
        onBack={() => setView('write')}
        onDone={() => {
          setDraft(null);
          setLanded(which);
          setView('deck');
        }}
      />
    );
  }

  if (safeView === 'write' || safeView === 'review') {
    return (
      <QuestionPage
        index={which}
        onBack={() => {
          setDraft(null);
          setView('deck');
        }}
        onReview={d => {
          setDraft(d);
          setView('review');
        }}
        live={live}
        nameShines={nameShines}
        draft={draft}
        initialText={
          live && which === 0 && !answersQuestion(live, which) && live.dreams.status === 'ready'
            ? live.dreams.data?.current?.body ?? ''
            : ''
        }
      />
    );
  }

  return (
    <GardenDeck
      onPick={open}
      onClose={onClose}
      placed={gardenPlaced(live, liveEmpty)}
      tiers={gardenTiers(live, liveEmpty)}
      own={live?.answers?.status === 'ready' && live.answers.data
        ? live.answers.data.answers.filter(answer => answer.questionKey === 'own').map(answer => ({ question: answer.question, body: answer.body }))
        : live || liveEmpty ? [] : [{ question: 'What do you want me to remember?', body: 'The laughter on the night we hung it, all of us on the floor.' }]}
      landed={landed}
      historicalSeals={live?.dreams.status === 'ready'
        ? live.dreams.data?.history.filter(dream => dream.tier === 'seal' && Boolean(dream.body)) ?? []
        : []}
      onPublishHistorical={live?.publishHistorical}
      withoutDream={live?.withoutDream}
    />
  );
};

/**
 * The first words, straight after the light: the dream's own two pages from the
 * garden (the dream leads, G55), without the deck around them. What was typed
 * survives going back to the light and coming in again.
 */
export const FirstWords: React.FC<{
  live: GardenLive;
  draft: GardenDraft | null;
  onDraft: (draft: GardenDraft) => void;
  onLeave: () => void;
  onPlaced: () => void;
}> = ({ live, draft, onDraft, onLeave, onPlaced }) => {
  const leave = (body: string) => {
    onDraft({ body, tier: 'shine', heirsMayShare: true, heirsShown: false });
    onLeave();
  };
  const [reading, setReading] = useState(false);
  if (reading && draft) {
    return <GardenReview question={slotQuestion(0).text} draft={draft} live={live} onBack={() => setReading(false)} onDone={onPlaced} />;
  }
  return (
    <QuestionPage index={0} live={live} draft={draft} onBack={leave}
      onReview={next => { onDraft(next); setReading(true); }} />
  );
};

/* ------------------------------------------------------------------ *
 * The deck. Adrian's Hinge picture (9 August 2026): many questions, you
 * choose the ones you want, tap one and fill it in, with a gate on each
 * for what shines and what stays yours. The dream leads, as it leads the
 * piece's page. The questions sit under his three times. Answered cards
 * carry their first lines, so the deck reads as the piece's own table of
 * contents. No count anywhere, and no state is a failure.
 * ------------------------------------------------------------------ */

/** Drafted 19 December 2026, not his: the deck's own small labels. */
const DREAM_LABEL = ph('Its dream');
const PLANT_IT = ph('Plant it');
const TEND_IT = ph('Add to your dream');
const OWN_LABEL = ph('Your own questions');
/* the three states as marks, past tense of his three homes (drafted, his to change) */
const MARK_SHINES = ph('Shining with the piece');
const MARK_KEPT = ph('Kept with the piece');
const MARK_SEALED = ph('Sealed');
const LANDED_LINE = ph('Placed. It lives with the piece now, and its light is warmer.');

function ph(line: string): string {
  PLACEHOLDERS.add(line);
  return line;
}

const cardStyle = (answered: boolean, lit: boolean): React.CSSProperties => ({
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  width: '100%',
  textAlign: 'left',
  padding: '16px 18px',
  cursor: 'pointer',
  background: answered ? 'rgba(212,184,138,.045)' : 'rgba(242,227,196,.02)',
  border: `1px solid ${lit ? C.brassEdge : answered ? 'rgba(212,184,138,.22)' : C.hair}`,
  borderRadius: 14,
  fontFamily: F.body,
  transition: 'border-color .4s ease, background .4s ease',
});

/**
 * The small lit mark on a card (wording record §5: "Each garden card carries
 * a small lit mark meaning 'this will shine'"). Words that shine carry a
 * lit point of light; kept and sealed words carry the plain name of their
 * home. Text and light only, no icon.
 */
const TierMark: React.FC<{ tier: DreamTier | null }> = ({ tier }) => {
  if (!tier) return null;
  const lit = tier === 'shine';
  return (
    <span data-garden-mark={tier} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontFamily: F.body, fontSize: 12, color: lit ? C.brass : C.inkQuiet }}>
      <span aria-hidden style={{ flex: 'none', width: 6, height: 6, borderRadius: '50%', background: lit ? C.brass : 'transparent', border: lit ? 0 : `1px solid ${C.inkQuiet}`, boxShadow: lit ? `0 0 8px 2px ${C.brassEdge}` : undefined }} />
      {lit ? MARK_SHINES : tier === 'keep' ? MARK_KEPT : MARK_SEALED}
    </span>
  );
};

/* the deck's three type sizes, shared so each is set once */
const dreamText: React.CSSProperties = { fontFamily: F.display, fontWeight: 300, fontSize: 22, lineHeight: 1.3, textWrap: 'pretty' };
const promptText: React.CSSProperties = { fontFamily: F.display, fontWeight: 300, fontSize: 19, lineHeight: 1.3, textWrap: 'pretty' };
const brassLine: React.CSSProperties = { background: 'none', border: 0, padding: 0, cursor: 'pointer', fontFamily: F.body, fontSize: 14.5, color: C.brass };

const excerpt: React.CSSProperties = {
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
  fontFamily: F.body,
  fontSize: 13,
  lineHeight: 1.6,
  color: 'rgba(242,227,196,.62)',
};

const GardenDeck: React.FC<{
  onPick: (slot: number) => void;
  onClose?: () => void;
  /** resolved real answers, or the deliberate shell samples, by slot */
  placed: (string | null)[];
  /** where each slot's words went, or null while it waits */
  tiers?: (DreamTier | null)[];
  /** the caretaker's own questions and their answers */
  own: Array<{ question: string; body: string }>;
  /** the slot that just landed, if any */
  landed: number | null;
  historicalSeals?: Array<{ id: string; body: string }>;
  onPublishHistorical?: (dreamId: string) => Promise<boolean>;
  withoutDream?: boolean;
}> = ({ withoutDream = false, onPick, onClose, placed, tiers = [], own, landed, historicalSeals = [], onPublishHistorical }) => {
  const [publishing, setPublishing] = useState<string | null>(null);
  const [publishFailed, setPublishFailed] = useState<string | null>(null);
  const publish = async (dreamId: string) => {
    if (!onPublishHistorical || publishing) return;
    setPublishing(dreamId);
    setPublishFailed(null);
    const ok = await onPublishHistorical(dreamId).catch(() => false);
    if (!ok) setPublishFailed(dreamId);
    setPublishing(null);
  };
  const asked = askedGardenQuestions();
  const dream = placed[0];
  const tending = asked.findIndex(question => question.key === 'dream-growing') + 1;
  const answered = placed.filter(Boolean).length + own.length;

  return (
    <Ground light="a" pad="44px 30px 30px">
      <RoomHead title={COPY.garden.title} onBack={onClose} />
      <RoomBody top={18}>
        {/* the piece's light, warmer with every answer, never a number */}
        <div data-garden-glow={gardenWarmth(answered).toFixed(2)} style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
          <div style={{ flex: 'none', margin: '-18px -14px -18px -18px' }}>
            <GlowDot size={84} warmth={gardenWarmth(answered)} breathing />
          </div>
          <Note>{COPY.garden.note}</Note>
        </div>
        {landed !== null && <p className="garden-landed" data-garden-landed style={{ ...brassLine, margin: '14px 0 0', cursor: undefined }}><Flag text={LANDED_LINE} /></p>}

        {/* the dream leads, as it leads the piece's page */}
        {!withoutDream && <div style={{ marginTop: 22 }}>
          <Eyebrow tone={C.brass}>{DREAM_LABEL}</Eyebrow>
          <button type="button" data-garden-card="dream" onClick={() => onPick(0)} style={{ ...cardStyle(Boolean(dream), landed === 0), marginTop: 10, padding: '20px 20px 18px' }}>
            {dream ? (
              <>
                <span style={{ ...dreamText, color: C.inkWarm }}>{dream}</span>
                <Eyebrow>{COPY.page.dreamCite}</Eyebrow>
                <TierMark tier="shine" />
              </>
            ) : (
              <>
                <span style={{ ...dreamText, color: C.ink }}><Flag text={COPY.garden.questions[0]} /></span>
                <span style={{ fontSize: 13, lineHeight: 1.6, color: C.inkQuiet }}><Flag text={DREAM_PROMPT.guide} /></span>
                <span style={{ ...brassLine, cursor: undefined }}><Flag text={PLANT_IT} /></span>
              </>
            )}
          </button>
          {dream && tending > 0 && (
            <button type="button" data-garden-card="tend" onClick={() => onPick(tending)} style={{ ...brassLine, marginTop: 10 }}>
              <Flag text={TEND_IT} />
            </button>
          )}
        </div>}

        {GARDEN_TIMES.map(({ time, label }) => (
          <div key={time} style={{ marginTop: 30 }} data-garden-time={time}>
            <Eyebrow>{ph(label)}</Eyebrow>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 10 }}>
              {asked.map((question, i) => {
                if (question.time !== time) return null;
                const slot = i + 1;
                const answer = placed[slot];
                return (
                  <button key={question.key} type="button" data-garden-card={question.key} onClick={() => onPick(slot)} style={cardStyle(Boolean(answer), landed === slot)}>
                    <span style={{ ...promptText, color: answer ? C.inkWarm : C.ink }}>
                      <Flag text={COPY.garden.questions[slot] ?? question.text} />
                    </span>
                    {answer && <span style={excerpt}>{answer}</span>}
                    {answer && <TierMark tier={tiers[slot] ?? null} />}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {/* the caretaker's own questions, then the card that asks a new one */}
        <div style={{ marginTop: 30 }}>
          {own.length > 0 && <Eyebrow>{OWN_LABEL}</Eyebrow>}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: own.length > 0 ? 10 : 0 }}>
            {own.map(answer => (
              <div key={answer.question + answer.body} style={{ ...cardStyle(true, false), cursor: 'default' }}>
                <span style={{ ...promptText, color: C.inkWarm }}>{answer.question}</span>
                <span style={excerpt}>{answer.body}</span>
              </div>
            ))}
            <button type="button" data-garden-card="own" onClick={() => onPick(OWN_SLOT)} style={{ ...cardStyle(false, landed === OWN_SLOT), flexDirection: 'row', alignItems: 'center', gap: 13, borderStyle: 'dashed' }}>
              <Plus />
              <span style={{ ...brassLine, color: C.ink, cursor: undefined }}>{COPY.garden.own}</span>
            </button>
          </div>
        </div>

        {historicalSeals.map(dream => (
          <div key={dream.id} style={{ paddingTop: 22 }}>
            <p style={{ fontFamily: F.body, fontSize: 14, lineHeight: 1.6, color: C.inkBody }}>{dream.body}</p>
            {LASTING_LINE && <Note top={10}>{LASTING_LINE}</Note>}
            <Brass onClick={() => { void publish(dream.id); }}>
              {publishFailed === dream.id ? COPY.states.offlineRetry : COPY.garden.tierShineTitle}
            </Brass>
            {publishFailed === dream.id && <Note top={10}>{COPY.states.offlineBody}</Note>}
          </div>
        ))}

        {onClose && (
          <div style={{ marginTop: 34, paddingTop: 18, borderTop: `1px solid ${C.hair}` }}>
            <TLink onClick={onClose}>{COPY.page.back}</TLink>
          </div>
        )}
      </RoomBody>
      <style>{`
        .garden-landed { animation: ignite .6s ease-out both; }
        [data-garden-card]:hover { border-color: ${C.brassEdge} !important; }
        [data-garden-card]:focus-visible { outline: 1px solid ${C.brass}; outline-offset: 2px; }
      `}</style>
    </Ground>
  );
};

/* ------------------------------------------------------------------ *
 * The three-tier control. Three quiet stacked choices, the drawn shape
 * from collector-primitives.html: title over a two-line truth, brass
 * border on the one that holds. The heirs' sub-choice sits under Keep,
 * on by default, and is hidden entirely under Seal, which already
 * answers the question.
 * ------------------------------------------------------------------ */

const TierRow: React.FC<{
  title: string;
  body: string;
  on: boolean;
  /** absent: the row is settled and cannot move */
  onPick?: () => void;
}> = ({ title, body, on, onPick }) => (
  <button
    type="button"
    onClick={onPick}
    disabled={!onPick}
    style={{
      display: 'flex',
      flexDirection: 'column',
      gap: 3,
      width: '100%',
      textAlign: 'left',
      padding: '11px 13px',
      cursor: onPick ? 'pointer' : 'default',
      background: on ? 'rgba(212,184,138,.05)' : 'none',
      border: `1px solid ${on ? C.brassEdge : C.hair}`,
      borderRadius: 10,
      fontFamily: F.body,
    }}
  >
    <span style={{ fontSize: 13.5, color: on ? C.brass : C.ink }}>
      <Flag text={title} />
    </span>
    <span style={{ fontSize: small(11.5), lineHeight: 1.5, color: C.inkQuiet }}>
      <Flag text={body} />
    </span>
  </button>
);

/** the heirs' right: label and note swap with the state, never a switch glyph */
const HeirsRow: React.FC<{ on: boolean; onToggle: () => void }> = ({ on, onToggle }) => (
  <button
    type="button"
    onClick={onToggle}
    style={{
      display: 'flex',
      flexDirection: 'column',
      gap: 2,
      width: '100%',
      textAlign: 'left',
      marginTop: 12,
      padding: '9px 2px 0',
      cursor: 'pointer',
      background: 'none',
      border: 0,
      borderTop: `1px solid ${C.hair}`,
      fontFamily: F.body,
    }}
  >
    <span style={{ fontSize: 12.5, color: on ? C.brass : C.ink }}>
      <Flag text={on ? COPY.garden.heirsOnTitle : COPY.garden.heirsOffTitle} />
    </span>
    <span style={{ fontSize: small(11.5), lineHeight: 1.5, color: C.inkQuiet }}>
      <Flag text={on ? COPY.garden.heirsOnNote : COPY.garden.heirsOffNote} />
    </span>
  </button>
);

const T = COPY.garden;

/**
 * The whole control, shaped by what already stands:
 *
 *   nothing yet, or a keep dream — three stacked choices, every allowed move
 *     open (keep→shine, keep→seal, and staying put). The heirs' sub-choice
 *     shows only while Keep is the selection.
 *   a shine dream — settled. It shines with the piece; there is no movement,
 *     because shine is permanent and un-shining does not exist.
 *   a sealed dream — the seal state, the writer's own access spoken plainly
 *     (tierSealWriterNote), and exactly one move: let it shine.
 *
 * The lit/tapped share moment (§6 "A question, opened"): shareOnLine under a
 * selection that will shine, shareOffLine under Seal, whose "nobody sees it
 * but you" is literally true. Keep carries no state line — its own body holds
 * the truth ("They may choose to let it shine one day"), and shareOffLine on
 * it would be the exact lie §6 forbids.
 */
const TierControl: React.FC<{
  tier: DreamTier;
  onTier: (t: DreamTier) => void;
  /** the standing dream's tier; null before first placement */
  settled: DreamTier | null;
  heirs: boolean;
  onHeirs: (on: boolean) => void;
  /**
   * Whether the heirs' choice can actually be kept. The demo always shows it
   * (the design is reviewable); the wired path shows it on the FIRST
   * placement, where the create call now carries heirsMayShare through
   * api.ts. Once a dream stands there is no wire to change the choice, so
   * the row hides rather than pretending — a toggle that silently saved
   * nothing would be a lie.
   */
  heirsChoosable: boolean;
}> = ({ tier, onTier, settled, heirs, onHeirs, heirsChoosable }) => {
  if (settled === 'shine') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <TierRow title={T.tierShineTitle} body={T.tierShineBody} on />
        <Note top={4}>{T.shareOnLine}</Note>
      </div>
    );
  }

  if (settled === 'seal') {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <TierRow title={T.tierSealTitle} body={T.tierSealBody} on={tier === 'seal'} onPick={() => onTier('seal')} />
        <TierRow title={T.tierShineTitle} body={T.tierShineBody} on={tier === 'shine'} onPick={() => onTier('shine')} />
        <Note top={4}>{tier === 'shine' ? T.shareOnLine : T.tierSealWriterNote}</Note>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <TierRow title={T.tierShineTitle} body={T.tierShineBody} on={tier === 'shine'} onPick={() => onTier('shine')} />
      <TierRow title={T.tierKeepTitle} body={T.tierKeepBody} on={tier === 'keep'} onPick={() => onTier('keep')} />
      <TierRow title={T.tierSealTitle} body={T.tierSealBody} on={tier === 'seal'} onPick={() => onTier('seal')} />
      {tier === 'keep' && heirsChoosable && <HeirsRow on={heirs} onToggle={() => onHeirs(!heirs)} />}
      {tier === 'shine' && <Note top={4}>{T.shareOnLine}</Note>}
      {tier === 'seal' && <Note top={4}>{T.shareOffLine}</Note>}
    </div>
  );
};

/* ------------------------------------------------------------------ *
 * A question, opened. One question, a plain rule, and the one real
 * decision under it. Place it commits NOTHING here: it carries the
 * draft to the review page, where the words are read back whole and
 * the one real press lives (§7).
 * ------------------------------------------------------------------ */

export const QuestionPage: React.FC<{
  index: number;
  /** leaving, with whatever was typed so far */
  onBack: (typed: string) => void;
  /** hand the draft to the review page; the actual placement happens there */
  onReview: (draft: GardenDraft) => void;
  /** wired: the standing dream and the yearly gate; the place call itself
   *  now belongs to the review page */
  live?: GardenLive;
  /** the caretaker's name lamp, for the §7 shine reminder. Absent, the
   *  demo flag answers in demo and the line stays dark when wired. */
  nameShines?: boolean;
  /** coming back from the review page: everything intact */
  draft?: GardenDraft | null;
  initialText?: string;
}> = ({
  index,
  onBack,
  onReview,
  live,
  nameShines,
  draft = null,
  initialText = '',
}) => {
  /* the standing dream, when the garden is wired. The dreams contract holds
     one current dream per piece, and it is what `place` touches. */
  /* a question that places a garden answer is always a first placement:
     the dream is not touched, nothing is locked, and the heirs' choice is open */
  const current = live && !answersQuestion(live, index) && live.dreams.status === 'ready'
    ? live.dreams.data?.current ?? null
    : null;
  const settled: DreamTier | null = current
    ? current.tier ?? (current.visibility === 'private' ? 'keep' : 'shine')
    : null;

  /* the yearly lock, pre-empted from eligibility: the standing dream's BODY
     settles outside the birthday window. First placement is always open, and
     tier moves are never gated. The server is the real gate — an unknown
     window reads open here and `place` answers 'locked' if it was not. */
  const bodyLocked = Boolean(live && current && !live.editWindowOpen);

  /* a draft coming back from the review page wins: everything intact */
  const [text, setText] = useState(draft?.body ?? initialText);
  const [tier, setTier] = useState<DreamTier>(draft?.tier ?? settled ?? 'shine');
  const [heirs, setHeirs] = useState(draft?.heirsMayShare ?? true);
  const [ownQuestion, setOwnQuestion] = useState(draft?.ownQuestion ?? '');
  /* the three homes open on a tap; a settled or chosen-before home opens them */
  const [tiersOpen, setTiersOpen] = useState(Boolean(draft && draft.tier !== 'shine'));
  const asking = slotQuestion(index);
  const own = index === OWN_SLOT;
  /* The dream: placing it is the choice to show it, and there is no switch
     for it anywhere (G16, wording record "The dream leads the page"). Only a
     dream already kept or sealed under the old control keeps its moves. */
  const isDream = index === 0 && !answersQuestion(live, index);
  const dreamShows = isDream && (settled === null || settled === 'shine');

  const heirsChoosable = !live || settled === null;

  /* whether the name would ride along with a shining placement: wired, only
     a threaded prop can say so (GardenLive carries no lamp state); demo, the
     flag keeps the reminder reviewable */
  const nameLit = nameShines ?? (!live && DEMO_NAME_SHINES);

  /* no commit here, and no outcome: the review page owns both. Empty words
     go nowhere, quietly, in demo and wired alike. */
  const toReview = () => {
    const body = bodyLocked ? current?.body ?? '' : text.trim();
    if (!body) return;
    const question = ownQuestion.trim().slice(0, OWN_QUESTION_MAX);
    if (own && !question) return;
    onReview({
      body,
      tier: dreamShows ? 'shine' : tier,
      heirsMayShare: heirs,
      heirsShown: heirsChoosable && !dreamShows,
      ...(own ? { ownQuestion: question } : {}),
    });
  };

  return (
    <Ground light="k" pad="44px 30px 30px">
      <RoomHead title={own ? COPY.garden.askOwn : isDream ? DREAM_LABEL : ph(GARDEN_TIMES.find(t => t.time === askedGardenQuestions()[index - 1]?.time)?.label ?? COPY.garden.title)} onBack={() => onBack(text)} />

      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', paddingTop: 22 }}>
        <div style={{ flex: 'none' }}>
          {own ? (
            <Field label={COPY.garden.ownField} hint={COPY.garden.ownHint} lit value={ownQuestion} onChange={setOwnQuestion} />
          ) : (
            <p data-garden-question style={{ margin: '0 0 10px', fontFamily: F.display, fontWeight: 300, fontSize: 27, lineHeight: 1.2, color: C.ink, textWrap: 'pretty' }}>
              <Flag text={asking.text} />
            </p>
          )}
          <Note top={own ? 12 : 0}>{own ? COPY.garden.ownNote : asking.guide}</Note>
          {dreamShows && <Note top={8}>{COPY.ritual.note}</Note>}
        </div>

        {bodyLocked ? (
          /* outside the window the words are readable, never editable: the
             standing body as plain text and a quiet held line under it. No
             field, no greyed field, no error. Tier moves below stay open. */
          <div className="collector-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingTop: 18 }}>
            <p style={{ margin: 0, fontFamily: F.body, fontSize: 15, lineHeight: 1.7, color: C.inkBody }}>
              {current?.body}
            </p>
            {(current?.added ?? []).map(more => (
              <React.Fragment key={more.id}>
                <Note top={14}>{`Added ${dayOf(more.createdAt)}`}</Note>
                <p style={{ margin: '4px 0 0', fontFamily: F.body, fontSize: 15, lineHeight: 1.7, color: C.inkBody, whiteSpace: 'pre-line' }}>{more.body}</p>
              </React.Fragment>
            ))}
            {/* what was written stays; writing on it has its own page (canon/rulings.md G78) */}
            <p style={{ margin: '16px 0 0' }}><a href="/words" data-garden-write-on style={{ ...brassLine, minHeight: 44, display: 'inline-flex', alignItems: 'center', textDecoration: 'underline', textUnderlineOffset: 4 }}>Add to this</a></p>
          </div>
        ) : (
          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', scrollbarWidth: 'none' }}>
            <Area value={text} hint={COPY.garden.answerHint} rows={own ? 3 : 5} onChange={setText} />
          </div>
        )}

        {/* the one real decision. Sharing is the default; the tiers are how
            you withhold, never a permission request. */}
        {!dreamShows && !tiersOpen && (
          /* the gate, folded to the one choice that holds, so the words get
             the room: open it to choose another home */
          <div style={{ flex: 'none', paddingTop: 14 }} data-garden-gate="folded">
            <TierRow
              title={tier === 'seal' ? T.tierSealTitle : tier === 'keep' ? T.tierKeepTitle : T.tierShineTitle}
              body={tier === 'seal' ? T.tierSealBody : tier === 'keep' ? T.tierKeepBody : T.tierShineBody}
              on
              onPick={() => setTiersOpen(true)}
            />
            <div style={{ paddingTop: 8 }}>
              <TLink onClick={() => setTiersOpen(true)}>{COPY.garden.whereLabel}</TLink>
            </div>
          </div>
        )}
        {!dreamShows && tiersOpen && <div style={{ flex: 'none', paddingTop: 16 }}>
          <TierControl
            tier={tier}
            onTier={setTier}
            settled={settled}
            heirs={heirs}
            onHeirs={setHeirs}
            heirsChoosable={heirsChoosable}
          />
        </div>}

        {/* no lock line here any more (§7: it left the writing screen
            entirely), no seal arm, no outcomes: the review page carries the
            warning, the honesty, the vow, and every landing. */}
      </div>

      <div
        style={{
          flex: 'none',
          marginTop: 'auto',
          paddingTop: 18,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <TLink onClick={() => onBack(text)}>{COPY.garden.finishLater}</TLink>
        <Brass onClick={toReview}>{COPY.garden.place}</Brass>
      </div>

      {/* the §7 reminder, under the two buttons: only when this placing
          would shine and the name is set to show */}
      {(dreamShows || tier === 'shine') && nameLit && (
        <div style={{ flex: 'none', paddingTop: 10 }}>
          <Note>{NAME_WILL_SHINE}</Note>
        </div>
      )}
    </Ground>
  );
};
