import React, { useEffect, useState } from 'react';

import ArtImage from '../../ArtImage';
import HonestLabel from '../foundation/HonestLabel';
import {
  CARD_H_MM, CARD_W_MM, clearCalibration, fromCardWidth, loadCalibration, NOMINAL_PX_PER_MM, saveCalibration, screenKey, sizeLabel, trueSizeCrop, type Calibration,
} from '../../../utils/v2/trueSize';

const WINDOW_MM = 80;

function storage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function currentScreen(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  return screenKey(window.screen?.width ?? window.innerWidth, window.screen?.height ?? window.innerHeight, window.devicePixelRatio || 1);
}

/**
 * True size (backlog 2F.2): an 8 cm window onto the work at its real size.
 * Approximate until the visitor matches a bank card once; the match is kept
 * on this device only and asked again on another screen.
 */
const TrueSize: React.FC<{ coverImage: string; alt: string; widthCm: number; heightCm: number }> = ({ coverImage, alt, widthCm, heightCm }) => {
  const [cal, setCal] = useState<Calibration>({ pxPerMm: NOMINAL_PX_PER_MM, calibrated: false });
  const [matching, setMatching] = useState(false);
  const [cardPx, setCardPx] = useState(Math.round(CARD_W_MM * NOMINAL_PX_PER_MM));

  useEffect(() => {
    const c = loadCalibration(storage(), currentScreen());
    setCal(c);
    setCardPx(Math.round(CARD_W_MM * c.pxPerMm));
  }, []);

  const crop = trueSizeCrop({ widthCm, heightCm }, WINDOW_MM, cal);

  return (
    <section aria-labelledby="true-size-heading" className="flex flex-col gap-4" data-true-size={cal.calibrated ? 'calibrated' : 'approximate'}>
      <h2 id="true-size-heading" className="v2-heading">At true size</h2>
      <HonestLabel kind="photograph">{sizeLabel(cal)} · {WINDOW_MM / 10} cm window</HonestLabel>
      <div className="relative overflow-hidden border border-v2-line-strong" style={{ width: crop.windowPx, height: crop.windowPx, maxWidth: '100%' }}>
        <div className="absolute" style={{ width: crop.imageW, height: crop.imageH, left: crop.offsetX, top: crop.offsetY }}>
          <ArtImage publicId={coverImage} alt={alt} variant="product" className="w-full h-full object-contain" draggable={false} />
        </div>
      </div>

      {matching ? (
        <div className="flex flex-col gap-3" data-calibrating>
          <p className="font-body text-base text-v2-ink-muted max-w-[50ch]">Hold any bank card against the screen and slide until the outline matches its long edge.</p>
          <div className="border-2 border-v2-brass" style={{ width: cardPx, height: cardPx * (CARD_H_MM / CARD_W_MM), maxWidth: '100%' }} aria-hidden="true" />
          <label className="flex flex-col gap-2 font-body text-sm text-v2-ink-muted">
            Card width
            <input
              type="range"
              min={Math.round(CARD_W_MM * NOMINAL_PX_PER_MM * 0.5)}
              max={Math.round(CARD_W_MM * NOMINAL_PX_PER_MM * 2.5)}
              value={cardPx}
              onChange={(e) => setCardPx(Number(e.target.value))}
              className="accent-[var(--color-v2-brass)]"
            />
          </label>
          <div className="flex gap-6">
            <button
              type="button"
              className="v2-caps text-sm text-v2-ground bg-v2-brass hover:bg-v2-ink px-5 py-3"
              onClick={() => {
                setCal(saveCalibration(storage(), fromCardWidth(cardPx), currentScreen()));
                setMatching(false);
              }}
            >
              It matches
            </button>
            <button type="button" className="v2-word text-sm" onClick={() => setMatching(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <div className="flex gap-6">
          <button type="button" className="v2-link font-body text-sm" onClick={() => setMatching(true)}>
            {cal.calibrated ? 'Measure the screen again' : 'Measure this screen with a bank card'}
          </button>
          {cal.calibrated && (
            <button
              type="button"
              className="v2-word text-sm"
              onClick={() => {
                clearCalibration(storage());
                setCal({ pxPerMm: NOMINAL_PX_PER_MM, calibrated: false });
              }}
            >
              Forget
            </button>
          )}
        </div>
      )}
    </section>
  );
};

export default TrueSize;
