/**
 * The choices a buyer can add to a piece: crystals, a wood frame and light. One home for the
 * live site's buy wizard (components/PieceConfigurator.tsx) and version 2's (components/v2/buy/
 * Configurator.tsx), so the options, prices and words stay the same on both. Prices come from
 * MADE_TO_ORDER_ADD_ONS in data/mockData.ts, never from an address bar.
 */
import { MADE_TO_ORDER_ADD_ONS } from '../data/mockData';
import type { Artwork } from '../types';
import { formatPrice } from './formatPrice';

export type AddOnKey = 'crystals' | 'woodFrame' | 'illumination';
export const ADD_ON_KEYS: readonly AddOnKey[] = ['crystals', 'woodFrame', 'illumination'];

function sizeCm(sizeStr: string): number | null {
  const match = sizeStr.match(/(\d+)/);
  if (!match) return null;
  const value = parseInt(match[1], 10);
  return /cm/i.test(sizeStr) ? value : value * 2.54;
}

/** Light tier from a size string like '29 cm', '58 cm', '24"'. Under 30 cm takes no light. */
export function getIlluminationTier(sizeStr: string): 'none' | 'medium' | 'large' | 'major' {
  const cm = sizeCm(sizeStr);
  if (cm == null) return 'medium';
  if (cm < 30) return 'none';
  if (cm <= 60) return 'medium';
  if (cm <= 90) return 'large';
  return 'major';
}

/** Crystal and frame tier from a size string. */
export function getAddOnSizeTier(sizeStr: string): 'small' | 'medium' | 'large' {
  const cm = sizeCm(sizeStr);
  if (cm == null) return 'small';
  if (cm <= 35) return 'small';
  if (cm <= 65) return 'medium';
  return 'large';
}

export interface AddOn {
  key: AddOnKey;
  /** The live site's own words. */
  label: string;
  note?: string;
  price: number;
  stripePriceId: string;
  /** How the request names it, e.g. "Crystals (+$30)". */
  asked: string;
}

/** The choices this piece offers at this size, in the live site's order. */
export function addOnsFor(art: Pick<Artwork, 'availableAddOns'>, sizeStr: string): AddOn[] {
  const offered = art.availableAddOns ?? ADD_ON_KEYS;
  const tier = getAddOnSizeTier(sizeStr);
  const light = getIlluminationTier(sizeStr);
  const out: AddOn[] = [];
  if (offered.includes('crystals')) {
    const a = MADE_TO_ORDER_ADD_ONS.crystals[tier];
    out.push({ key: 'crystals', label: a.label, price: a.price, stripePriceId: a.stripePriceId, asked: `Crystals (+${formatPrice(a.price)})` });
  }
  if (offered.includes('woodFrame')) {
    const a = MADE_TO_ORDER_ADD_ONS.woodFrame[tier];
    out.push({ key: 'woodFrame', label: a.label, price: a.price, stripePriceId: a.stripePriceId, asked: `Wood frame (+${formatPrice(a.price)})` });
  }
  if (offered.includes('illumination') && light !== 'none') {
    const a = MADE_TO_ORDER_ADD_ONS.illumination[light];
    out.push({ key: 'illumination', label: a.label, note: 'LED installation included. We will finalize the light design together after your order.', price: a.price, stripePriceId: a.stripePriceId, asked: `Illumination (+${formatPrice(a.price)})` });
  }
  return out;
}

/** Add-on keys as the address carries them: addons=crystals,woodFrame. Unknown words are dropped. */
export function readAddOns(param: string | null): AddOnKey[] {
  return (param ?? '').split(',').filter((k): k is AddOnKey => (ADD_ON_KEYS as readonly string[]).includes(k));
}
