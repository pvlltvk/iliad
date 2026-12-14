import { describe, expect, it } from 'vitest';
import { easeInOut, refText, routeWidth, runningTotal, totalShips } from './catalogueModel.ts';

const fleets = [{ ships: 50 }, { ships: 30 }, { ships: 40 }];

describe('runningTotal', () => {
  it('counts the earlier fleets plus the share of the current one', () => {
    expect(runningTotal(fleets, 0, 0)).toBe(0);
    expect(runningTotal(fleets, 0, 1)).toBe(50);
    expect(runningTotal(fleets, 1, 0.5)).toBe(65);
    expect(runningTotal(fleets, 2, 1)).toBe(120);
  });

  it('clamps the progress', () => {
    expect(runningTotal(fleets, 1, 4)).toBe(80);
    expect(runningTotal(fleets, 1, -1)).toBe(50);
  });

  it('sums every contingent', () => {
    expect(totalShips(fleets)).toBe(120);
  });
});

describe('easeInOut', () => {
  it('runs from 0 to 1 and is monotonic', () => {
    expect(easeInOut(0)).toBe(0);
    expect(easeInOut(1)).toBe(1);
    expect(easeInOut(0.5)).toBeCloseTo(0.5);
    expect(easeInOut(0.3)).toBeLessThan(easeInOut(0.6));
  });
});

describe('routeWidth', () => {
  it('grows with the ship count', () => {
    expect(routeWidth(100)).toBeGreaterThan(routeWidth(50));
    expect(routeWidth(50)).toBeGreaterThan(routeWidth(3));
  });
});

describe('refText', () => {
  it('uses an en dash for the line range', () => {
    expect(refText('2.494-510')).toBe('2.494–510');
  });
});
