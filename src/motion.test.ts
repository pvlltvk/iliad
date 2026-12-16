import { describe, expect, it } from 'vitest';
import { staggerDelay } from './motion.ts';

describe('staggerDelay', () => {
  it('grows with the index', () => {
    expect(staggerDelay(0, 50)).toBe(0);
    expect(staggerDelay(3, 50)).toBe(150);
  });

  it('caps the wait so late items never lag', () => {
    expect(staggerDelay(200, 50)).toBe(staggerDelay(10, 50));
  });
});
