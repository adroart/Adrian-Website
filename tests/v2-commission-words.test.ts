import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { BUDGET_PRESETS, COMMON_QUESTIONS, INQUIRE_WORDS, sentWords } from '../components/v2/commission/doors';

// The live inquiry page, whitespace folded, so line breaks in JSX don't matter.
const live = readFileSync(new URL('../components/Inquire.tsx', import.meta.url), 'utf8').replace(/\s+/g, ' ');

describe('version 2 commission keeps the live inquiry page words', () => {
  it('every sentence comes from components/Inquire.tsx unchanged', () => {
    for (const key of ['subtitle', 'intro', 'selective', 'pull', 'past', 'formTitle', 'hello', 'visionLabel', 'visionPlaceholder', 'start', 'optional', 'optionalHelp', 'budgetLabel', 'locationHint', 'direct', 'change', 'nextTitle', 'questionsTitle', 'selectPath', 'whileYouWait', 'another'] as const) {
      assert.ok(live.includes(INQUIRE_WORDS[key]), `${key} differs from the live page`);
    }
    for (const c of COMMON_QUESTIONS) {
      assert.ok(live.includes(c.q), c.q);
      assert.ok(live.includes(c.a), `answer to ${c.q}`);
    }
    for (const b of BUDGET_PRESETS) assert.ok(live.includes(`'${b}'`), b);
  });

  it('offers a call from $1,000 up, email below or with no budget', () => {
    assert.match(sentWords('personal', '$1,000 to $5,000').next, /schedule a call/);
    assert.match(sentWords('spaces', '$15,000+').next, /schedule a call/);
    assert.equal(sentWords('personal', 'Under $1,000').next, "I'll be in touch within a few days by email.");
    assert.equal(sentWords('spaces', '').next, "I'll be in touch within a few days by email.");
    for (const d of ['personal', 'spaces'] as const) {
      const w = sentWords(d, '');
      assert.ok(live.includes(w.line), w.line);
      assert.ok(live.includes(w.suggest.label), w.suggest.label);
    }
  });
});
