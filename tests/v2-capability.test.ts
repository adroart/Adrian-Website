import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseTier, stepDown, tierFor } from '../components/v2/foundation/capability';

const base = { webgl2: true, memoryGb: 8, saveData: false, reducedMotion: false };

describe('device tiers (backlog BP6)', () => {
  it('gives full 3D only with WebGL2, 4 GB or more and no data saver', () => {
    assert.equal(tierFor(base), 'full');
    assert.equal(tierFor({ ...base, memoryGb: undefined }), 'full');
    assert.equal(tierFor({ ...base, memoryGb: 2 }), 'light');
    assert.equal(tierFor({ ...base, saveData: true }), 'light');
  });
  it('falls to still with no WebGL2 or with reduced motion', () => {
    assert.equal(tierFor({ ...base, webgl2: false }), 'still');
    assert.equal(tierFor({ ...base, reducedMotion: true }), 'still');
  });
  it('can be forced for testing, and ignores unknown values', () => {
    assert.equal(tierFor({ ...base, webgl2: false, forced: 'full' }), 'full');
    assert.equal(tierFor({ ...base, forced: 'nonsense' }), 'full');
    assert.equal(parseTier('light'), 'light');
    assert.equal(parseTier(null), null);
  });
  it('steps down one tier after a failed load', () => {
    assert.equal(stepDown('full'), 'light');
    assert.equal(stepDown('light'), 'still');
    assert.equal(stepDown('still'), 'still');
  });
});
