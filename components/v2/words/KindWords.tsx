import React from 'react';

import { kindWordsFor, signature, type CommissionDoor, type KindWords as Words, type KindWordsKind } from '../../../data/v2/kindWords';
import { isPreview } from '../foundation/isPreview';

/**
 * Kind words, set like a quotation in a book: the words in the display
 * face, then a hairline and the signature in small capitals. No stars, no
 * logos, no portraits. Where nothing real and approved exists, the live site
 * shows nothing; the preview shows samples with the Sample stamp
 * (data/v2/kindWords.ts).
 */
export const SignedWords: React.FC<{ w: Words; size?: 'lg' | 'md' }> = ({ w, size = 'md' }) => (
  <figure className="flex flex-col gap-4" data-kind-words={w.id} data-kind={w.kind}>
    <blockquote className={`font-display text-v2-title leading-snug ${size === 'lg' && w.words.length <= 200 ? 'text-2xl' : 'text-xl'}`}>
      <p>“{w.words}”</p>
    </blockquote>
    <figcaption className="flex flex-col gap-1 border-t border-v2-line pt-3 max-w-[22rem]">
      <span className="v2-data text-v2-ink">{signature(w)}</span>
      {w.about && <span className="font-body text-sm text-v2-ink-muted">{w.about}</span>}
      {w.sample && <span className="v2-sample-stamp self-start mt-2" data-sample-stamp data-honest-label="placeholder">Sample</span>}
    </figcaption>
  </figure>
);

/** The words for one place, preview-aware. */
export function kindWordsHere(where: { kind: KindWordsKind; door?: CommissionDoor; workId?: string }): Words[] {
  return kindWordsFor(where, isPreview());
}

/** Adrian page: a short, quiet row of words from people, often with no work to show. */
export const WordsRow: React.FC = () => {
  const words = kindWordsHere({ kind: 'admiration' });
  if (words.length === 0) return null;
  return (
    <section aria-labelledby="kind-words-heading" className="px-5 md:px-8 py-20 md:py-28" data-kind-words-row>
      <div className="max-w-6xl mx-auto flex flex-col gap-12">
        <h2 id="kind-words-heading" className="v2-caps text-sm text-v2-brass">In their words</h2>
        <div className="grid md:grid-cols-3 gap-12 md:gap-0 md:divide-x md:divide-v2-line">
          {words.map((w, i) => (
            <div key={w.id} className={`v2-rise md:px-10 first:md:pl-0 last:md:pr-0 ${i === 1 ? 'md:pt-16' : ''}`} style={{ animationDelay: `${0.15 * i}s` }}>
              <SignedWords w={w} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

/** A commission door: one or two people on how it was to work with him. */
export const WorkingWords: React.FC<{ door: CommissionDoor }> = ({ door }) => {
  const words = kindWordsHere({ kind: 'working', door });
  if (words.length === 0) return null;
  return (
    <section aria-labelledby="working-words-heading" className="grid lg:grid-cols-12 gap-x-8 gap-y-10 py-14 md:py-20 border-t border-v2-line" data-kind-words-door={door}>
      <h2 id="working-words-heading" className="v2-heading lg:col-span-4">Working with Adrian</h2>
      <div className="lg:col-span-8 grid sm:grid-cols-2 gap-12">
        {words.map((w) => <SignedWords key={w.id} w={w} size="lg" />)}
      </div>
    </section>
  );
};

/** A piece page: its caretaker on living with it, only when there are such words for this piece. */
export const LivingWords: React.FC<{ workId: string }> = ({ workId }) => {
  const words = kindWordsHere({ kind: 'living', workId });
  if (words.length === 0) return null;
  return (
    <section aria-label="From its caretaker" className="flex flex-col gap-4 max-w-[62ch]" data-kind-words-piece={workId}>
      <p className="v2-data text-v2-brass">From its caretaker</p>
      {words.map((w) => <SignedWords key={w.id} w={w} />)}
    </section>
  );
};
