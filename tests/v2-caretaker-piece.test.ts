import assert from 'node:assert/strict';
import { test } from 'node:test';

import { seriesLine, swapsFor, swapText } from '../components/v2/caretaker/realPiece';

const doorways = { title: 'Doorways Of The Unknown - 48', series: 'Universal Language', category: 'Multidimensional Art' };

test('his sample piece becomes the real one in his walk-through words', () => {
  const swaps = swapsFor(doorways);
  assert.equal(seriesLine(doorways), 'Universal Language 48');
  assert.equal(
    swapText('Registering Earth’s Breath · Universal Language 1', swaps),
    'Registering Doorways Of The Unknown · Universal Language 48',
  );
});

test('a piece outside a numbered series names its series or kind', () => {
  assert.equal(seriesLine({ title: 'Creation Unfolding', series: undefined, category: 'Multidimensional Art' }), 'Multidimensional Art');
  assert.equal(seriesLine({ title: 'Seed', series: 'Mandala', category: 'Multidimensional Art' }), 'Mandala');
});

test('on the new site a verified scan opens the journey on the piece page, only with the caretaker switch on', async () => {
  const { readFileSync } = await import('node:fs');
  const source = readFileSync('components/WorksPage.tsx', 'utf8');
  assert.match(
    source,
    /if \(LAUNCH_FLAGS\.artExperience && legacyOn && publicCode && verifiedIdentity && artwork\) \{\s*return <Navigate replace to=\{`\$\{piecePath\(artwork\)\}\/begin\?\$\{searchParams\.toString\(\)\}`\} \/>;/,
  );
});
