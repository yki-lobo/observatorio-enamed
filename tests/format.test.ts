import test from 'node:test';
import assert from 'node:assert/strict';
import {
  activeYearForEdition,
  fmtDec,
  fmtDeltaPct,
  fmtDeltaPp,
  fmtInt,
  fmtPct,
} from '../src/utils/format';

test('fmtDeltaPp uses non-breaking space before pp and preserves sign/comma', () => {
  assert.equal(fmtDeltaPp(2.4), '+2,4\u00A0pp');
  assert.equal(fmtDeltaPp(-1.5), '-1,5\u00A0pp');
  assert.equal(fmtDeltaPp(0), '0,0\u00A0pp');
  assert.equal(fmtDeltaPp(null), '—');
});

test('fmtPct, fmtDec, fmtInt, fmtDeltaPct format pt-BR numbers accurately', () => {
  assert.equal(fmtPct(89.5), '89,5%');
  assert.equal(fmtPct(null), '—');
  assert.equal(fmtDec(62.34), '62,3');
  assert.equal(fmtInt(39005), '39.005');
  assert.equal(fmtDeltaPct(-31.3), '-31,3%');
  assert.equal(fmtDeltaPct(12.5), '+12,5%');
});

test('activeYearForEdition resolves 2025 vs 2026/compare correctly', () => {
  assert.equal(activeYearForEdition('2025'), '2025');
  assert.equal(activeYearForEdition('2026'), '2026');
  assert.equal(activeYearForEdition('compare'), '2026');
});
