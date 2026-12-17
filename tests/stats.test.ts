import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyHomogeneity,
  computeLinearRegression,
  formatPValue,
  median,
  splitQuadrants,
  studentTTwoTailedP,
} from '../src/utils/stats';

describe('stats linear regression & correlation', () => {
  it('computes exact OLS slope, intercept, Pearson r, R², and Spearman rho on linear data', () => {
    const pts = [
      { x: -40, y: 12 },
      { x: -30, y: 9 },
      { x: -20, y: 6 },
      { x: -10, y: 3 },
      { x: 0, y: 0 },
      { x: 10, y: -3 },
    ];
    const reg = computeLinearRegression(pts);
    assert.ok(reg);
    assert.equal(reg.n, 6);
    assert.ok(Math.abs(reg.slope - -0.3) < 1e-9);
    assert.ok(Math.abs(reg.intercept - 0) < 1e-9);
    assert.ok(Math.abs(reg.pearsonR - -1) < 1e-9);
    assert.ok(Math.abs(reg.rSquared - 1) < 1e-9);
    assert.ok(Math.abs(reg.spearmanRho - -1) < 1e-9);
    assert.ok(Math.abs(reg.effectPer10PctDrop - 3) < 1e-9);
    assert.equal(reg.pValue, 0);
  });

  it('handles noisy data with valid two-tailed Student-t p-value', () => {
    const pts = [
      { x: -50, y: 14 },
      { x: -40, y: 8 },
      { x: -30, y: 10 },
      { x: -20, y: 4 },
      { x: -10, y: 5 },
      { x: 0, y: 1 },
      { x: 10, y: -2 },
      { x: 20, y: -1 },
      { x: 30, y: -7 },
      { x: 40, y: -6 },
    ];
    const reg = computeLinearRegression(pts);
    assert.ok(reg);
    assert.ok(reg.pearsonR < -0.9);
    assert.ok(reg.pValue < 0.001);
    assert.equal(reg.linePoints.length, 2);
    assert.equal(reg.linePoints[0].x, -50);
    assert.equal(reg.linePoints[1].x, 40);
  });

  it('returns null when fewer than 3 valid points are given', () => {
    assert.equal(computeLinearRegression([{ x: 1, y: 2 }, { x: 3, y: 4 }]), null);
  });

  it('computes known Student-t p-values accurately', () => {
    // t = 2.0 with df = 60 => p ≈ 0.05
    const p = studentTTwoTailedP(2.0, 60);
    assert.ok(Math.abs(p - 0.05) < 0.002);
    assert.equal(formatPValue(0.00001), '<\u00A00,0001');
    assert.equal(formatPValue(0.0004), '<\u00A00,001');
    assert.equal(formatPValue(0.042), '0,04');
  });

  it('splits quadrants and computes median & homogeneity labels cleanly', () => {
    const q = splitQuadrants([
      { x: -20, y: 5 },
      { x: -10, y: 2 },
      { x: 10, y: 3 },
      { x: -5, y: -4 },
      { x: 15, y: -2 },
    ]);
    assert.equal(q.shrinkUp.length, 2);
    assert.equal(q.growUp.length, 1);
    assert.equal(q.shrinkDown.length, 1);
    assert.equal(q.growDown.length, 1);
    assert.equal(median([10, 2, 8, 4]), 6);
    assert.equal(classifyHomogeneity(9.5)?.tone, 'high');
    assert.equal(classifyHomogeneity(13)?.tone, 'mid');
    assert.equal(classifyHomogeneity(17)?.tone, 'low');
  });
});
