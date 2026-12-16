import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { deriveAnonymousRelationship } from '../components/collector/anonymousRelationship.ts';

const ready = (data: unknown) => ({ status: 'ready', data }) as never;

describe('anonymous piece relationship', () => {
  it('reads a held piece with no public lineage as registered, never unclaimed', () => {
    assert.equal(deriveAnonymousRelationship(ready({ kind: 'not_found' }), true), 'registered');
  });
  it('keeps not_found unclaimed when the piece is not held or the record is missing', () => {
    assert.equal(deriveAnonymousRelationship(ready({ kind: 'not_found' }), false), 'unclaimed');
    assert.equal(deriveAnonymousRelationship(ready({ kind: 'not_found' }), undefined), 'unclaimed');
  });
  it('leaves every other outcome unchanged', () => {
    assert.equal(deriveAnonymousRelationship({ status: 'loading' }, true), 'loading');
    assert.equal(deriveAnonymousRelationship({ status: 'failed' }, false), 'registered');
    assert.equal(deriveAnonymousRelationship(ready({ kind: 'dark' }), true), 'unclaimed');
    assert.equal(deriveAnonymousRelationship(ready({ kind: 'unavailable' }), false), 'registered');
    assert.equal(deriveAnonymousRelationship(ready({ kind: 'ok', events: [] }), true), 'unclaimed');
    assert.equal(deriveAnonymousRelationship(ready({ kind: 'ok', events: [{ eventType: 'first_bound' }] }), false), 'registered');
  });
});
