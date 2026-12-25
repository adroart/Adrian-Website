import { test } from 'node:test';
import assert from 'node:assert/strict';

import { DEFAULT_CONFIG } from '../utils/pricing/config';
import { customerRange } from '../utils/pricing/engine';
import type { CustomerInputs } from '../utils/pricing/types';

/** The kind of design comes first and the range follows from it (Adrian, 25 December 2026). */
const base: CustomerInputs = { sizeCategory: 'large', complexity: 'layered', finishId: 'painted', illumination: 'none' };

test('without a figure from Adrian, both kinds of design read as the range did before', () => {
  const before = customerRange(base, DEFAULT_CONFIG);
  assert.deepEqual(customerRange({ ...base, design: 'existing' }, DEFAULT_CONFIG), before);
  assert.deepEqual(customerRange({ ...base, design: 'custom' }, DEFAULT_CONFIG), before);
});

test('once Adrian sets it, a one-of-a-kind design starts higher than one based on his designs', () => {
  const config = { ...DEFAULT_CONFIG, customDesignPercent: 0.4 };
  const existing = customerRange({ ...base, design: 'existing' }, config);
  const custom = customerRange({ ...base, design: 'custom' }, config);
  assert.ok(custom.low > existing.low);
  assert.ok(custom.high > existing.high);
  assert.deepEqual(existing, customerRange(base, DEFAULT_CONFIG));
});
