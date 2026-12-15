import React from 'react';

/**
 * A row of words where one is chosen (features.md F4). The chosen word is
 * shown by ink and an underline, never by a badge or an icon.
 */
function TextSwitch<T extends string>({
  options,
  value,
  onChange,
  label,
  className = '',
  size = 'text-sm',
}: {
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T | null;
  onChange: (value: T) => void;
  label: string;
  className?: string;
  size?: string;
}) {
  return (
    <div role="group" aria-label={label} className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${className}`}>
      {options.map((o, i) => (
        <React.Fragment key={o.value}>
          {i > 0 && <span aria-hidden="true" className="text-v2-line-strong">·</span>}
          <button type="button" className={`v2-word ${size}`} aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
            {o.label}
          </button>
        </React.Fragment>
      ))}
    </div>
  );
}

export default TextSwitch;
