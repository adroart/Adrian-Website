/**
 * The door from a caretaker's piece page to the lights of that piece. The
 * Lightweaver site opens on its pieces screen with this plate selected. The
 * public code is the plate's own public identifier, never the Ownership Code.
 */
const LIGHTS_ORIGIN = 'https://led.mandalacodes.com';

export function lightsDoorUrl(publicCode: string): string | null {
  if (!/^AR-[A-Z0-9]{8}$/.test(publicCode)) return null;
  return `${LIGHTS_ORIGIN}/#screen=pieces&plate=${publicCode}`;
}
