import React from 'react';

/**
 * A row of plain colour squares: the colours a piece's light is showing.
 * No icons, no labels on the squares themselves. The colours arrive already
 * validated by the server (#rrggbb, at most six); this re-checks so a bad
 * value can never reach a style attribute.
 */
const HEX = /^#[0-9a-f]{6}$/i;

export function lightDateLabel(updatedAt: number): string {
  const date = new Date(updatedAt);
  if (!Number.isFinite(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

const PieceLightSwatches: React.FC<{ colors: string[]; size?: number; outline?: string }> = ({
  colors,
  size = 28,
  outline = 'rgba(128,128,128,0.45)',
}) => {
  const safe = colors.filter((color) => typeof color === 'string' && HEX.test(color)).slice(0, 6);
  if (safe.length === 0) return null;
  return (
    <div
      data-testid="piece-light-swatches"
      style={{ display: 'flex', flexWrap: 'wrap', gap: 6, paddingTop: 10 }}
    >
      {safe.map((color, index) => (
        <span
          key={`${color}-${index}`}
          role="img"
          aria-label={`Colour ${color}`}
          title={color}
          style={{
            display: 'block', width: size, height: size, background: color,
            border: `1px solid ${outline}`,
          }}
        />
      ))}
    </div>
  );
};

export default PieceLightSwatches;
