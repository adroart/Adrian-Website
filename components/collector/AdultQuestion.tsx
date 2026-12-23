import React, { useEffect, useId, useRef } from 'react';
import { offerToAsk } from './adultAsk';
import { C, F } from './tokens';
import { Brass } from './ui';

/* PROPOSED wording, Adrian's to change. */
export const ADULT = {
  question: 'Are you 18 or older?',
  why: 'What you share here can be seen by anyone, so we ask once.',
  yes: 'Yes, I am',
  no: 'No, keep it private',
};

/** The question itself, over whatever they were doing. See adultAsk.ts. */
const AdultQuestion: React.FC = () => {
  const dialog = useRef<HTMLDialogElement>(null);
  const answer = useRef<((yes: boolean) => void) | null>(null);
  const head = useId();
  const why = useId();

  const settle = (yes: boolean) => {
    const waiting = answer.current;
    answer.current = null;
    dialog.current?.close();
    waiting?.(yes);
  };

  useEffect(() => {
    const stop = offerToAsk(() => new Promise<boolean>((resolve) => {
      // A second request while the question is open waits for nobody: the first keeps it.
      if (answer.current || !dialog.current) { resolve(false); return; }
      answer.current = resolve;
      dialog.current.showModal();
    }));
    return () => { stop(); answer.current?.(false); answer.current = null; };
  }, []);

  return (
    <>
    <style>{'[data-adult-question]::backdrop{background:rgba(0,0,0,.6)}'}</style>
    <dialog
      ref={dialog}
      aria-labelledby={head}
      aria-describedby={why}
      data-adult-question
      onCancel={(event) => { event.preventDefault(); settle(false); }}
      style={{
        margin: 'auto', width: 'min(360px, calc(100vw - 40px))', padding: '28px 24px 20px', textAlign: 'center',
        color: C.ink, background: C.ground, border: `1px solid ${C.hairStrong}`, fontFamily: F.body,
      }}
    >
      <h2 id={head} style={{ margin: 0, fontFamily: F.display, fontWeight: 400, fontSize: 'var(--text-title, 26px)', lineHeight: 1.25 }}>{ADULT.question}</h2>
      <p id={why} style={{ margin: '12px 0 22px', color: C.inkBody, fontSize: 'var(--text-body)', lineHeight: 1.5 }}>{ADULT.why}</p>
      <div style={{ display: 'grid', justifyItems: 'center', gap: 8 }}>
        <Brass onClick={() => settle(true)}>{ADULT.yes}</Brass>
        <button type="button" onClick={() => settle(false)}
          style={{ minHeight: 44, padding: '0 12px', background: 'none', border: 0, cursor: 'pointer', color: C.inkBody, fontFamily: F.body, fontSize: 'var(--text-small)' }}>
          {ADULT.no}
        </button>
      </div>
    </dialog>
    </>
  );
};

export default AdultQuestion;
