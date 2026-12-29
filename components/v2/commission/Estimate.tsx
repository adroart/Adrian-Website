import React, { useEffect, useMemo, useState } from 'react';

import { fetchConfig } from '../../../utils/pricing/api';
import { loadConfig } from '../../../utils/pricing/config';
import { CURRENCIES, formatInCurrency } from '../../../utils/pricing/currency';
import { customerRange } from '../../../utils/pricing/engine';
import { TALK_FROM_USD } from '../../../data/v2/customPrice';
import type { CustomerInputs, PricingConfig } from '../../../utils/pricing/types';

/**
 * "Find your range", the estimate Adrian already built
 * (components/pricing/PricingExplorer.tsx, docs/pricing-tool.md), brought
 * into the conversation: the same four choices, the same engine and tuned
 * model, his words unchanged. The range moves as the visitor chooses, and
 * what they chose travels with the inquiry.
 */
export const ESTIMATE_WORDS = {
  title: 'Find your range',
  intro: 'Every piece is made to its own dimensions and depth. Choose what calls to you and see the range it tends to fall in. A starting point for a conversation, not a final price.',
  rangeLabel: 'Typical range',
  // Draft from Adrian's words, 25 December 16:05 ("The cost for custom design makes it variable... It's a contacted thing"); waits for his yes.
  custom: 'A one-of-a-kind design varies too much to give a range here. Its price is worked out with you in conversation.',
  // Past a sheet of plywood, or about $10,000 (H38). Waits for his yes.
  talk: 'A piece this size is priced in conversation. Arrange a call or write to Adrian directly.',
  note: 'An estimate. The final price is confirmed once the specific design, dimensions, and details are settled together.',
  approx: 'Non-USD figures are approximate, converted from USD.',
} as const;

const SIZES_IMPERIAL = [
  { value: 'small', label: 'Small · 6 to 12"' },
  { value: 'medium', label: 'Medium · 12 to 24"' },
  { value: 'large', label: 'Large · 24 to 36"' },
  { value: 'statement', label: 'Statement · 36 to 48"' },
  { value: 'over', label: 'Larger · over 48"' },
] as const;
const SIZES_METRIC = [
  { value: 'small', label: 'Small · 15 to 30 cm' },
  { value: 'medium', label: 'Medium · 30 to 60 cm' },
  { value: 'large', label: 'Large · 60 to 90 cm' },
  { value: 'statement', label: 'Statement · 90 to 122 cm' },
  { value: 'over', label: 'Larger · over 122 cm' },
] as const;
/** First, which kind of piece: the range follows from it (Adrian, 25 December 15:44, in his words:
 *  "one-of-a-kind, unique custom design or something that is based off something already have").
 *  Wording waits for his yes. */
const DESIGN = [
  { value: 'custom', label: 'One of a kind, a unique custom design' },
  { value: 'existing', label: 'Based on a design Adrian already has' },
] as const;
const COMPLEXITY = [
  { value: 'simple', label: 'Simple' },
  { value: 'layered', label: 'Layered' },
  { value: 'intricate', label: 'Intricate' },
] as const;
const ILLUMINATION = [
  { value: 'none', label: 'None' },
  { value: 'simple', label: 'Lit from within' },
  { value: 'custom', label: 'Custom light programming' },
] as const;

/** The estimate's size for a size already chosen on the piece or in a room, e.g. "150 cm" or "180 × 120 cm": the longest side decides. */
export function sizeCategoryFor(size: string | undefined): CustomerInputs['sizeCategory'] | null {
  const sides = (size ?? '').match(/\d+(?:\.\d+)?/g)?.map(Number);
  if (!sides?.length) return null;
  const cm = Math.max(...sides) * (/cm/i.test(size!) ? 1 : 2.54);
  if (cm <= 30) return 'small';
  if (cm <= 60) return 'medium';
  return cm <= 90 ? 'large' : 'statement';
}

export interface EstimateState {
  /** True once the visitor has chosen something, so untouched defaults are never sent as their choice. */
  chosen: boolean;
  /** The choices as words, for the record and the studio. */
  lines: { label: string; value: string }[];
  /** "$1,200 to $1,900" in the chosen currency. */
  range: string;
}

/** A row of boxes, one chosen. */
export function Boxes<T extends string>({ label, value, options, onChange, columns }: {
  label: string;
  value: T | '';
  options: readonly { value: T; label: string }[];
  onChange: (v: T) => void;
  columns?: string;
}) {
  const id = `boxes-${label.toLowerCase().replace(/\W+/g, '-')}`;
  return (
    <div className="flex flex-col gap-2">
      <p id={id} className="v2c-label">{label}</p>
      <div role="radiogroup" aria-labelledby={id} className={`grid gap-2 ${columns ?? 'grid-cols-2 sm:grid-cols-4'}`}>
        {options.map((o) => (
          <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className="v2c-pick" onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const Estimate: React.FC<{ onChange: (s: EstimateState) => void; size?: string }> = ({ onChange, size }) => {
  // The cached or default model first, then Adrian's tuned model from the server.
  const [config, setConfig] = useState<PricingConfig>(loadConfig);
  useEffect(() => {
    let alive = true;
    fetchConfig().then((c) => { if (alive) setConfig(c); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  const [inputs, setInputs] = useState<CustomerInputs>(() => ({
    sizeCategory: sizeCategoryFor(size) ?? 'medium',
    complexity: 'layered',
    finishId: config.finishes[1]?.id ?? config.finishes[0]?.id ?? 'painted',
    illumination: 'none',
  }));
  // Coming from a piece or a room means one of his designs; otherwise the visitor says first.
  const [design, setDesign] = useState<'custom' | 'existing' | ''>(size ? 'existing' : '');
  const [chosen, setChosen] = useState(false);
  // The last size band is bigger than a sheet of plywood, so it is a conversation and never the band below's range (H38).
  const [over, setOver] = useState(false);
  const [currency, setCurrency] = useState('USD');
  const set = <K extends keyof CustomerInputs>(key: K, v: CustomerInputs[K]) => {
    setChosen(true);
    setInputs((p) => ({ ...p, [key]: v }));
  };

  const sizes = config.measurementUnit === 'metric' ? SIZES_METRIC : SIZES_IMPERIAL;
  const finishes = useMemo(() => config.finishes.map((f) => ({ value: f.id, label: f.label })), [config]);
  const range = useMemo(() => customerRange(inputs, config), [inputs, config]);
  // A one-of-a-kind design varies too much to range (H32): no figure is shown or sent for it.
  const talk = design === 'existing' && (over || range.high >= TALK_FROM_USD);
  const rangeText = design === 'existing' && !talk ? `${formatInCurrency(range.low, currency)} to ${formatInCurrency(range.high, currency)}` : '';

  useEffect(() => {
    onChange({
      // No range is shown, or sent, until the kind of design is known.
      chosen: chosen && !!design,
      range: rangeText,
      lines: [
        { label: 'Design', value: DESIGN.find((d) => d.value === design)?.label ?? '' },
        { label: 'Size', value: sizes.find((s) => s.value === (over ? 'over' : inputs.sizeCategory))?.label ?? '' },
        { label: 'Complexity', value: COMPLEXITY.find((s) => s.value === inputs.complexity)?.label ?? '' },
        { label: 'Finish', value: finishes.find((s) => s.value === inputs.finishId)?.label ?? '' },
        { label: 'Illumination', value: ILLUMINATION.find((s) => s.value === inputs.illumination)?.label ?? '' },
      ],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen, rangeText, inputs, over, design, sizes, finishes]);

  return (
    <div className="flex flex-col gap-6" data-estimate>
      <p className="v2c-read text-v2-paper-muted max-w-[62ch]">{ESTIMATE_WORDS.intro}</p>
      <Boxes label="Design" value={design} options={DESIGN} onChange={(v) => { setChosen(true); setDesign(v); }} columns="grid-cols-1 sm:grid-cols-2" />
      <Boxes label="Size, by its longest side" value={over ? 'over' : inputs.sizeCategory} options={sizes} onChange={(v) => { setOver(v === 'over'); set('sizeCategory', v === 'over' ? 'statement' : v); }} columns="grid-cols-2 sm:grid-cols-3" />
      <Boxes label="Complexity" value={inputs.complexity} options={COMPLEXITY} onChange={(v) => set('complexity', v)} columns="grid-cols-3" />
      <Boxes label="Finish" value={inputs.finishId} options={finishes} onChange={(v) => set('finishId', v)} columns="grid-cols-1 sm:grid-cols-3" />
      <Boxes label="Illumination" value={inputs.illumination} options={ILLUMINATION} onChange={(v) => set('illumination', v)} columns="grid-cols-1 sm:grid-cols-3" />
      {design === 'custom' && <div className="v2c-range" data-estimate-custom>
        <p className="v2c-label">{ESTIMATE_WORDS.rangeLabel}</p>
        <p className="v2c-read text-v2-paper-muted max-w-[62ch]">{ESTIMATE_WORDS.custom}</p>
      </div>}
      {talk && <div className="v2c-range" data-estimate-talk>
        <p className="v2c-label">{ESTIMATE_WORDS.rangeLabel}</p>
        <p className="v2c-read text-v2-paper-muted max-w-[62ch]">{ESTIMATE_WORDS.talk}</p>
      </div>}
      {design === 'existing' && !talk && <div className="v2c-range" data-estimate-range>
        <div className="flex items-center justify-between gap-4">
          <p className="v2c-label">{ESTIMATE_WORDS.rangeLabel}</p>
          <select value={currency} onChange={(e) => setCurrency(e.target.value)} aria-label="Currency" className="v2c-currency">
            {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
          </select>
        </div>
        <p className="v2c-figure" aria-live="polite">{rangeText}</p>
        <p className="font-body text-sm text-v2-paper-muted max-w-[62ch]">
          {ESTIMATE_WORDS.note}{currency !== 'USD' && ` ${ESTIMATE_WORDS.approx}`}
        </p>
      </div>}
    </div>
  );
};

export default Estimate;
