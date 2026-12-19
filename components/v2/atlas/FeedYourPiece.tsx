import React from 'react';
import { Link } from 'react-router-dom';

import { FULL_ARCHIVE } from '../../../data/mockData';
import { piecePath } from '../../../utils/pieceSlug';
import { OPENING_WORK_ID } from '../workDisplay';

import { GARDEN_WORDS, askedGardenQuestions } from '../../../utils/gardenQuestions';
import HonestLabel from '../foundation/HonestLabel';
import { isPreview } from '../foundation/isPreview';

/*
 * Feeding the fire, as the real act (canon/rulings.md G40): a place to put
 * your love and intention into your piece, not a picture of it. Adrian,
 * 16 December 2026: "having a place that you can put your love and intention
 * into... not just one sentence, this could be a paragraph. These could be
 * questions. They connect to the art piece. And they live with the art piece."
 *
 * It shows how, in plain words, then the garden's own questions and its three
 * homes for words, in the garden's locked wording (GARDEN_WORDS, kept identical to
 * components/collector/copy.ts COPY.garden by a test), and the way in. The act itself happens in the caretaker's
 * garden (components/collector/garden.tsx), which places the words on the
 * piece (functions/api/collector/garden.js); what shines comes back here
 * through the dream board. Nothing on this section is typed or sent.
 */

const TIERS = [
  [GARDEN_WORDS.tierShineTitle, GARDEN_WORDS.tierShineBody],
  [GARDEN_WORDS.tierKeepTitle, GARDEN_WORDS.tierKeepBody],
  [GARDEN_WORDS.tierSealTitle, GARDEN_WORDS.tierSealBody],
] as const;

const FeedYourPiece: React.FC = () => {
  const preview = isPreview();
  const questions = askedGardenQuestions();
  // The real garden page (G50), on the piece you said is yours, else the opening piece.
  const yours = typeof window !== 'undefined' ? window.localStorage.getItem('ar-yours') : null;
  const piece = FULL_ARCHIVE.find((a) => a.id === (yours ?? OPENING_WORK_ID ?? 'UL-102')) ?? FULL_ARCHIVE[0];
  const gardenPath = `${piecePath(piece)}/garden`;
  return (
    <section aria-labelledby="feed-heading" className="grid gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]" data-v2="feed-your-piece">
      <div className="flex flex-col gap-5">
        <h2 id="feed-heading" className="v2-heading">Feed your piece</h2>
        {/* PLACEHOLDER paragraph: Adrian writes the real one (G40 asks for a paragraph that teaches how). */}
        <div className="v2-reading flex flex-col gap-4 text-v2-ink" data-feed-how>
          <p>
            Your piece can hold more than a place on the wall. Sit with it for a while and answer one of its
            questions, in as many words as it takes: why it came home with you, what you were living through,
            who you hope holds it after you.
          </p>
          <p>
            What you write is placed into the piece itself and stays with it. You choose where each answer
            lives. The ones you let shine join the dreams on this board, with no name, beside the place the
            piece lives. Each time you return and add to it, its light on the globe grows brighter.
          </p>
        </div>
        {preview && <HonestLabel kind="placeholder">Adrian's own words replace this paragraph</HonestLabel>}
        <p className="font-body text-v2-ink-muted">{GARDEN_WORDS.note}</p>
        {preview ? (
          <Link to={gardenPath} className="self-start v2-caretaker-action" data-feed-garden>Walk the garden</Link>
        ) : (
          <p className="v2-data text-v2-ink-muted">Your piece's own page opens its garden.</p>
        )}
      </div>

      <div className="flex flex-col gap-8">
        <div className="flex flex-col gap-3">
          <p className="v2-data text-v2-ink-muted">{GARDEN_WORDS.title}</p>
          <ol className="flex flex-col border-t border-v2-line" data-feed-questions>
            {questions.map((q, i) => (
              <li key={q.key} className="flex items-baseline gap-5 py-3 border-b border-v2-line">
                <span className="v2-data text-v2-ink-muted tabular-nums">{String(i + 1).padStart(2, '0')}</span>
                <span className="font-body text-lg text-v2-ink">{q.text}</span>
              </li>
            ))}
            <li className="flex items-baseline gap-5 py-3 border-b border-v2-line">
              <span className="v2-data text-v2-ink-muted tabular-nums">{String(questions.length + 1).padStart(2, '0')}</span>
              <span className="font-body text-lg text-v2-ink-muted italic">{GARDEN_WORDS.own}</span>
            </li>
          </ol>
          {preview && questions.some((q) => q.placeholder) && (
            <HonestLabel kind="placeholder">Drawn from Adrian's own words, his to change</HonestLabel>
          )}
        </div>
        <ul className="grid gap-4 sm:grid-cols-3" data-feed-tiers>
          {TIERS.map(([title, body]) => (
            <li key={title} className="flex flex-col gap-2 border border-v2-line p-4">
              <span className="font-body text-v2-title">{title}</span>
              <span className="font-body text-sm leading-relaxed text-v2-ink-muted">{body}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default FeedYourPiece;
