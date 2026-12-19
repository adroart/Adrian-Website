import { test } from 'node:test';
import assert from 'node:assert/strict';
import { atPos, pickPresets, posOf, readCustom, scaleFor, scaledTo, stops, writeCustom } from '../utils/v2/sizeScale';

const o = (cm: number, own = false) => ({ size: own ? `${cm} cm*` : `${cm} cm`, widthCm: cm, heightCm: cm });

test('presets: Small, Medium, Large from the real sizes, the piece own size as Medium when it sits between', () => {
  const p = pickPresets([o(90), o(29), o(44), o(58), o(70)], '58 cm');
  assert.deepEqual(p.map((x) => [x.name, x.widthCm]), [['Small', 29], ['Medium', 58], ['Large', 90]]);
  assert.deepEqual(pickPresets([o(40), o(80)]).map((x) => x.name), ['Small', 'Large']);
  assert.deepEqual(pickPresets([o(40)]).map((x) => x.name), ['Its size']);
});

test('first half presets, second half bigger in 5 cm steps up to what the wall takes', () => {
  const s = scaleFor(pickPresets([o(29), o(58), o(90)]), 183);
  assert.equal(s.toCm, 180);
  assert.ok(s.custom);
  assert.ok(posOf(s, { size: '90 cm' }) <= 66);
  assert.deepEqual(atPos(s, 10), { preset: s.presets[0] });
  assert.deepEqual(atPos(s, 100), { customCm: 180 });
  assert.deepEqual(atPos(s, 83), { customCm: 135 });
  const st = stops(s);
  assert.equal(st.length, 3 + 18);
  assert.ok(st.every((v, i) => i === 0 || v > st[i - 1]));
});

test('no room to go bigger: presets take the whole track', () => {
  const s = scaleFor(pickPresets([o(29), o(58), o(90)]), 92);
  assert.equal(s.custom, false);
  assert.ok(posOf(s, { size: '90 cm' }) > 50);
});

test('custom keeps the proportions and survives the address', () => {
  assert.deepEqual(scaledTo({ widthCm: 60, heightCm: 90 }, 120), { widthCm: 120, heightCm: 180 });
  const m = readCustom('UL-102:140|SIG-102:5|bad|X:nope');
  assert.deepEqual([...m], [['UL-102', 140]]);
  assert.equal(writeCustom(new Map([['A', 100], ['B', 50]]), ['B']), 'B:50');
});
