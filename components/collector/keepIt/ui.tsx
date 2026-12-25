import React from 'react';
import { C, F } from '../tokens';
import { Body, Eyebrow, Flag, Ground, Head } from '../ui';

/* Boxes, never a single line to type on (canon D11), and a tonal walnut
   button, never a bright one (canon D15). */

export const Box: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  autoFocus?: boolean;
} & Pick<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'autoComplete' | 'inputMode' | 'maxLength' | 'name'>> = ({
  label, value, onChange, rows, ...input
}) => {
  const style: React.CSSProperties = {
    display: 'block', width: '100%', boxSizing: 'border-box', marginTop: 8, padding: '13px 15px',
    background: 'color-mix(in srgb, black 20%, transparent)', border: `1px solid ${C.hairStrong}`, borderRadius: 10,
    fontFamily: F.body, fontSize: 'var(--text-body)', lineHeight: 1.5, color: C.ink, resize: 'none',
  };
  return (
    <label style={{ display: 'block' }}>
      <Eyebrow size={10.5}><Flag text={label} /></Eyebrow>
      {rows
        ? <textarea rows={rows} value={value} maxLength={input.maxLength} onChange={event => onChange(event.target.value)} style={style} />
        : <input {...input} value={value} spellCheck={false} onChange={event => onChange(event.target.value)} style={style} />}
    </label>
  );
};

export const Tonal: React.FC<{ children: string; onClick?: () => void; busy?: boolean }> = ({ children, onClick, busy }) => (
  <button
    type={onClick ? 'button' : 'submit'}
    onClick={onClick}
    disabled={busy}
    style={{
      width: '100%', minHeight: 52, padding: '0 28px', borderRadius: 999, cursor: busy ? 'default' : 'pointer',
      background: `color-mix(in srgb, ${C.ink} 10%, transparent)`, border: `1px solid color-mix(in srgb, ${C.ink} 16%, transparent)`, color: C.ink,
      fontFamily: F.body, fontSize: 'var(--text-body)', opacity: busy ? 0.6 : 1,
    }}
  >
    <Flag text={children} />
  </button>
);

/** Another way through, met before the boxes: its name, and what happens there. */
export const Door: React.FC<{ children: string; note: string; onClick: () => void; busy?: boolean }> = ({ children, note, onClick, busy }) => (
  <button
    type="button"
    aria-label={children}
    onClick={onClick}
    disabled={busy}
    style={{
      display: 'block', width: '100%', padding: '14px 15px', borderRadius: 10, textAlign: 'left', cursor: 'pointer',
      background: `color-mix(in srgb, ${C.ink} 5%, transparent)`, border: `1px solid ${C.hairStrong}`,
    }}
  >
    <span style={{ display: 'block', fontFamily: F.body, fontSize: 'var(--text-body)', color: C.ink }}><Flag text={children} /></span>
    <span style={{ display: 'block', paddingTop: 3, fontFamily: F.body, fontSize: 'var(--text-meta)', color: C.inkBody }}><Flag text={note} /></span>
  </button>
);

export const Quiet: React.FC<{ children: string; onClick: () => void; busy?: boolean }> = ({ children, onClick, busy }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={busy}
    style={{
      minHeight: 44, padding: '0 8px', background: 'none', border: 0, cursor: 'pointer',
      fontFamily: F.body, fontSize: 'var(--text-meta)', color: C.inkBody,
    }}
  >
    <Flag text={children} />
  </button>
);

/** One screen: a head, a few words, its boxes, and what you can do at the foot. */
export const KeepScreen: React.FC<{
  head: string;
  body?: string;
  body2?: string;
  children?: React.ReactNode;
  /** said aloud too: what went wrong, or that something was sent */
  notice?: string | null;
  foot?: React.ReactNode;
  onSubmit?: () => void;
}> = ({ head, body, body2, children, notice, foot, onSubmit }) => (
  /* the frame is a whole screen tall and starts under the site bar, so the foot stays clear of it */
  <Ground light="c" pad="40px 26px calc(18px + var(--nav-height, 0px))">
    <form
      noValidate
      onSubmit={event => { event.preventDefault(); onSubmit?.(); }}
      style={{ position: 'relative', display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}
    >
      <Head size={34}><Flag text={head} /></Head>
      {body && <Body top={14}>{body}</Body>}
      {body2 && <Body top={14}>{body2}</Body>}
      {children && <div style={{ display: 'grid', gap: 18, paddingTop: 26 }}>{children}</div>}
      <p role="status" style={{ margin: '14px 0 0', minHeight: 22, fontFamily: F.body, fontSize: 'var(--text-meta)', lineHeight: 1.5, color: C.inkWarm }}>
        {notice && <Flag text={notice} />}
      </p>
      <div style={{ marginTop: 'auto', display: 'grid', justifyItems: 'center', gap: 6 }}>{foot}</div>
    </form>
  </Ground>
);
