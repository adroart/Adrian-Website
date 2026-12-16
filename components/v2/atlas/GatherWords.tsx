import React, { useLayoutEffect, useRef } from 'react';

import { useReducedMotion } from '../foundation/useReducedMotion';

/** A small fixed scatter, the same every time for the same word position. */
function scatter(i: number): { x: number; y: number; r: number } {
  const a = Math.sin((i + 1) * 12.9898) * 43758.5453;
  const b = Math.sin((i + 1) * 78.233) * 12345.6789;
  const fa = a - Math.floor(a);
  const fb = b - Math.floor(b);
  return { x: (fa - 0.5) * 260, y: (fb - 0.5) * 180, r: (fa - fb) * 28 };
}

/**
 * Words that burst apart and come back together into the sentence, so a
 * reader sees the words arrive as one dream (Adrian, 16 December 2026: "words
 * kind of exploding and coming back together so people understand what it
 * is"). Plays once each time the words change. Under reduced motion the words
 * are simply there. The text is ordinary text for reading, selecting and
 * screen readers at all times; only its pieces move.
 */
const GatherWords: React.FC<{
  text: string;
  className?: string;
  as?: 'p' | 'span';
  /**
   * When given, the words that can carry a thread become buttons: following
   * one gathers every piece whose words share it. `threadOf` says which words
   * can (utils/dreamBoard.ts threadWord).
   */
  onWord?: (word: string) => void;
  threadOf?: (raw: string) => string | null;
  /** true: the words are simply there, without gathering (answers under the dream) */
  still?: boolean;
}> = ({ text, className = '', as = 'p', onWord, threadOf, still = false }) => {
  const reduced = useReducedMotion();
  const host = useRef<HTMLElement | null>(null);

  useLayoutEffect(() => {
    const el = host.current;
    if (!el || reduced || still || typeof el.animate !== 'function') return;
    const words = Array.from(el.querySelectorAll<HTMLElement>('[data-word]'));
    const total = words.length;
    words.forEach((word, i) => {
      const s = scatter(i);
      word.animate(
        [
          { transform: `translate(${s.x}px, ${s.y}px) rotate(${s.r}deg) scale(0.6)`, opacity: 0, filter: 'blur(6px)' },
          { opacity: 1, filter: 'blur(0)', offset: 0.7 },
          { transform: 'none', opacity: 1, filter: 'blur(0)' },
        ],
        { duration: 1100, delay: Math.min(600, (i / Math.max(1, total)) * 600), easing: 'cubic-bezier(.2,.7,.2,1)', fill: 'backwards' },
      );
    });
  }, [text, reduced, still]);

  const parts = text.split(/(\s+)/);
  const Tag = as;
  return (
    <Tag ref={host as React.Ref<HTMLParagraphElement>} className={className} data-gather-words>
      {parts.map((part, i) => {
        if (/^\s+$/.test(part)) return part;
        const thread = onWord && threadOf ? threadOf(part) : null;
        if (thread && onWord) {
          return (
            <button
              key={i}
              type="button"
              data-word
              data-word-thread={thread}
              onClick={() => onWord(thread)}
              title={`Every piece whose words carry "${thread}"`}
              className="inline-block will-change-transform underline decoration-dotted decoration-v2-line decoration-1 underline-offset-[0.25em] hover:decoration-solid hover:decoration-v2-brass focus-visible:decoration-v2-brass"
            >
              {part}
            </button>
          );
        }
        return <span key={i} data-word className="inline-block will-change-transform">{part}</span>;
      })}
    </Tag>
  );
};

export default GatherWords;
