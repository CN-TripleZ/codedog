import { describe, it, expect } from 'vitest';
import { BUILTIN_MODEL_PROFILES, type ModelProfile } from './models.js';

describe('BUILTIN_MODEL_PROFILES', () => {
  it('contains at least 2 profiles', () => {
    expect(BUILTIN_MODEL_PROFILES.length).toBeGreaterThanOrEqual(2);
  });

  it('every profile has non-empty name/model/baseUrl', () => {
    for (const p of BUILTIN_MODEL_PROFILES) {
      expect(p.name).toBeTruthy();
      expect(p.model).toBeTruthy();
      expect(p.baseUrl).toBeTruthy();
    }
  });

  it('names are unique', () => {
    const names = BUILTIN_MODEL_PROFILES.map((p) => p.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('includes deepseek as first profile (stable default)', () => {
    expect(BUILTIN_MODEL_PROFILES[0].name).toBe('deepseek');
    expect(BUILTIN_MODEL_PROFILES[0].model).toBe('deepseek-chat');
    expect(BUILTIN_MODEL_PROFILES[0].baseUrl).toBe('https://api.deepseek.com');
  });

  it('includes siliconflow profile', () => {
    const sf = BUILTIN_MODEL_PROFILES.find((p) => p.name === 'siliconflow');
    expect(sf).toBeDefined();
    expect(sf?.model).toBe('Qwen/Qwen2.5-7B-Instruct');
    expect(sf?.baseUrl).toBe('https://api.siliconflow.cn/v1');
  });

  it('every profile satisfies ModelProfile type', () => {
    for (const p of BUILTIN_MODEL_PROFILES) {
      const _: ModelProfile = p; // type-level check
      expect(typeof _.requiresApiKey).toBe('boolean');
      expect(typeof _.description).toBe('string');
    }
  });
});
