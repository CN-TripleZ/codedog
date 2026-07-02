import { describe, it, expect } from 'vitest';
import { pickVariant, type BannerVariant } from './bannerVariants.js';

describe('pickVariant', () => {
  it('returns a value within the known variants', () => {
    const v: BannerVariant = pickVariant();
    expect(v).toBeDefined();
    expect(typeof v.art).toBe('string');
    expect(typeof v.title).toBe('string');
    expect(v.art.length).toBeGreaterThan(0);
    expect(v.title.length).toBeGreaterThan(0);
  });

  it('returns a variant containing the dog art shape', () => {
    const v = pickVariant();
    expect(v.art).toContain('@');
    expect(v.art.split('\n').length).toBe(5);
  });
});
