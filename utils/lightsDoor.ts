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

/**
 * The way to help when a piece's light is out: a short path on the Lightweaver
 * site that needs no account. The title is only words for its screens.
 */
export function lightHelpUrl(publicCode: string, title = ''): string | null {
  if (!lightsDoorUrl(publicCode)) return null;
  const name = title.trim().slice(0, 60);
  return `${LIGHTS_ORIGIN}/#screen=help&plate=${publicCode}${name ? `&name=${encodeURIComponent(name)}` : ''}`;
}
