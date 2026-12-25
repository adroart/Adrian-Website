import React, { useState } from 'react';

import { kindWordsFor, signature, type CommissionDoor, type KindWords as Words, type KindWordsKind } from '../../../data/v2/kindWords';
import { notesOn } from '../foundation/notes';

/**
 * Kind words, set like a quotation in a book (canon W16): one line of theirs
 * large, their full words in the reading face, a short rule, the signature.
 * No bars, marks, stars, logos or portraits. Where nothing real and approved
 * exists the page shows nothing. Praise nobody gave is never shown to a visitor:
 * samples, with their Sample stamp, show only with Adrian's notes on (?notes=1) (data/v2/kindWords.ts). Styles: `.v2-kw` in src/master.css.
 */
export const SignedWords: React.FC<{ w: Words }> = ({ w }) => (
  <figure className="v2-kw" data-kind-words={w.id} data-kind={w.kind}>
    {w.pull && <p className="v2-kw-pull" aria-hidden="true">{w.pull}</p>}
    <blockquote className={w.pull ? 'v2-kw-words' : 'v2-kw-pull'}>
      <p>{w.words}</p>
      {w.more && <p className="mt-5">{w.more}</p>}
    </blockquote>
    <span className="v2-kw-rule" aria-hidden="true" />
    <figcaption className="v2-kw-sign">
      <span className="v2-data text-v2-title">{signature(w)}</span>
      {w.about && <span className="v2-kw-about">{w.about}</span>}
      {w.sample && <span className="v2-sample-stamp mt-2" data-sample-stamp>Sample</span>}
    </figcaption>
  </figure>
);

/** The words for one place. Samples only for Adrian, with his notes on. */
export function kindWordsHere(where: { kind: KindWordsKind; door?: CommissionDoor; workId?: string }): Words[] {
  return kindWordsFor(where, notesOn());
}

/** One voice at a time; when there are more, their names switch between them. */
const Voices: React.FC<{ words: Words[]; label: string }> = ({ words, label }) => {
  const [i, setI] = useState(0);
  const w = words[Math.min(i, words.length - 1)];
  return (
    <div className="flex flex-col items-center gap-10">
      <div key={w.id} className="v2-kw-fade w-full">
        <SignedWords w={w} />
      </div>
      {words.length > 1 && (
        <div className="v2-kw-voices" role="group" aria-label={label}>
          {words.map((x, n) => (
            <button key={x.id} type="button" className="v2-kw-voice" aria-pressed={n === i} onClick={() => setI(n)}>
              {x.name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

/** Adrian page: words from people, often with no work to show. */
export const WordsRow: React.FC = () => {
  const words = kindWordsHere({ kind: 'admiration' });
  if (words.length === 0) return null;
  return (
    <section aria-labelledby="kind-words-heading" className="px-5 md:px-8 py-24 md:py-32 flex flex-col items-center gap-14" data-kind-words-row>
      <h2 id="kind-words-heading" className="v2-caps text-sm text-v2-brass">In their words</h2>
      <Voices words={words} label="Choose whose words" />
    </section>
  );
};

/** A commission door: how it was to work with him. */
export const WorkingWords: React.FC<{ door: CommissionDoor }> = ({ door }) => {
  const words = kindWordsHere({ kind: 'working', door });
  if (words.length === 0) return null;
  return (
    <section aria-labelledby="working-words-heading" className="py-20 md:py-28 border-t border-v2-line flex flex-col items-center gap-14" data-kind-words-door={door}>
      <h2 id="working-words-heading" className="v2-caps text-sm text-v2-brass">Working with Adrian</h2>
      <Voices words={words} label="Choose whose words" />
    </section>
  );
};

/** A piece page: its caretaker on living with it, only when there are such words for this piece. */
export const LivingWords: React.FC<{ workId: string }> = ({ workId }) => {
  const words = kindWordsHere({ kind: 'living', workId });
  if (words.length === 0) return null;
  return (
    <section aria-label="From its keeper" className="flex flex-col items-center gap-8 pt-10" data-kind-words-piece={workId}>
      <p className="v2-data text-v2-brass">From its keeper</p>
      <Voices words={words} label="Choose whose words" />
    </section>
  );
};
