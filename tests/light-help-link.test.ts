// The "Is its light out?" door on a plate's public page.
// Run: npx tsx --test tests/light-help-link.test.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { lightHelpUrl } from '../utils/lightsDoor.ts';

test('the help link carries the plate and the title, and nothing for a bad plate', () => {
  assert.equal(lightHelpUrl('AR-AUUXBZ9X', 'Lotus & Fern'), 'https://led.mandalacodes.com/#screen=help&plate=AR-AUUXBZ9X&name=Lotus%20%26%20Fern');
  assert.equal(lightHelpUrl('AR-AUUXBZ9X'), 'https://led.mandalacodes.com/#screen=help&plate=AR-AUUXBZ9X');
  assert.equal(lightHelpUrl('not a plate', 'Lotus'), null);
});

test('the door is offered only for a piece whose light is on the public record', () => {
  const page = readFileSync(new URL('../components/WorksPage.tsx', import.meta.url), 'utf8');
  assert.match(page, /const helpHref = light \? lightHelpUrl\(/);
});
