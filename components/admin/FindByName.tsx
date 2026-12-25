import React, { useState } from 'react';

export type FindOption = { value: string; title: string; note: string };

const SHOWN = 8;

export function findByName(options: FindOption[], text: string): FindOption[] {
  const needle = text.trim().toLowerCase();
  if (!needle) return [];
  return options.filter((one) => `${one.title} ${one.note} ${one.value}`.toLowerCase().includes(needle)).slice(0, SHOWN);
}

/**
 * Choose a work or a piece by its name. Typing its exact reference still works,
 * whether or not the list has it, so a pasted id is never refused here.
 */
export const FindByName: React.FC<{
  id: string;
  options: FindOption[];
  value: string;
  onChange: (value: string) => void;
  className?: string;
  placeholder?: string;
}> = ({ id, options, value, onChange, className, placeholder }) => {
  /* null once something is chosen: the box then reads the chosen name */
  const [typed, setTyped] = useState<string | null>(null);
  const chosen = options.find((one) => one.value === value);
  const found = typed === null || chosen ? [] : findByName(options, typed);

  const type = (text: string) => {
    setTyped(text);
    onChange(text.trim());
  };
  const choose = (one: FindOption) => {
    setTyped(null);
    onChange(one.value);
  };

  return (
    <div>
      <input
        id={id}
        className={`${className ?? ''} w-full`}
        value={typed ?? chosen?.title ?? value}
        onChange={(event) => type(event.target.value)}
        onBlur={() => { if (chosen) setTyped(null); }}
        placeholder={placeholder}
        autoComplete="off"
        required
      />
      {chosen && <p className="mt-1 font-body text-sm normal-case tracking-normal text-wood-700">{chosen.note}</p>}
      {found.length > 0 && (
        <ul aria-label="Matches" className="mt-1 border border-wood-300 divide-y divide-wood-200">
          {found.map((one) => (
            <li key={one.value}>
              <button type="button" onClick={() => choose(one)}
                style={{ minHeight: 'var(--control-h)' }} className="w-full p-2 text-left font-body text-sm normal-case tracking-normal text-wood-900 hover:bg-wood-100">
                {one.title} <span className="text-wood-700">· {one.note}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
