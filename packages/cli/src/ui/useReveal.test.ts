import { describe, it, expect } from 'vitest';
import { nextRevealStep } from './useReveal.js';

describe('nextRevealStep', () => {
  it('marks done when visibleLines reaches totalLines', () => {
    expect(nextRevealStep(5, 5)).toEqual({ visibleLines: 5, done: true });
  });

  it('marks done when visibleLines exceeds totalLines', () => {
    expect(nextRevealStep(6, 5)).toEqual({ visibleLines: 6, done: true });
  });

  it('marks done immediately when totalLines is 0', () => {
    expect(nextRevealStep(0, 0)).toEqual({ visibleLines: 0, done: true });
  });

  it('advances by one when not yet at total', () => {
    expect(nextRevealStep(0, 3)).toEqual({ visibleLines: 1, done: false });
    expect(nextRevealStep(1, 3)).toEqual({ visibleLines: 2, done: false });
    expect(nextRevealStep(2, 3)).toEqual({ visibleLines: 3, done: false });
  });

  it('produces the expected 0->N sequence', () => {
    let state = { visibleLines: 0, done: false };
    const sequence: number[] = [];
    for (let i = 0; i < 10; i++) {
      state = nextRevealStep(state.visibleLines, 3);
      if (!state.done) sequence.push(state.visibleLines);
      else break;
    }
    expect(sequence).toEqual([1, 2, 3]);
    expect(state.done).toBe(true);
  });
});
