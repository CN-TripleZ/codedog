import { describe, it, expect, vi, type Mock } from 'vitest';
import { runCommand, type CommandContext } from './router.js';
import { BUILTIN_MODEL_PROFILES, type ModelProfile } from '@codedog/core';

type MockCtx = Omit<
  CommandContext,
  | 'switchModelProfile'
  | 'setApiKey'
  | 'setModel'
  | 'newConversation'
  | 'listSkills'
  | 'listSessions'
> & {
  switchModelProfile: Mock<(profile: ModelProfile) => { apiKeyMissing: boolean }>;
  setApiKey: Mock<(value: string) => void>;
  setModel: Mock<(m: string) => void>;
  newConversation: Mock<() => void>;
  listSkills: Mock<() => void>;
  listSessions: Mock<() => Promise<void>>;
};

function makeCtx(overrides: Partial<MockCtx> = {}): MockCtx {
  return {
    cwd: '/cwd',
    model: 'deepseek-chat',
    setModel: vi.fn(),
    switchModelProfile: vi.fn(() => ({ apiKeyMissing: false })),
    setApiKey: vi.fn(),
    apiKey: '',
    newConversation: vi.fn(),
    listSkills: vi.fn(),
    listSessions: vi.fn(async () => {}),
    ...overrides,
  };
}

function captureLog(fn: () => void): string[] {
  const lines: string[] = [];
  const orig = console.log;
  console.log = (s: string) => lines.push(s);
  try {
    fn();
  } finally {
    console.log = orig;
  }
  return lines;
}

describe('runCommand /model', () => {
  it('/model (no arg) prints current model and list', () => {
    const ctx = makeCtx({ model: 'deepseek-chat' });
    const lines = captureLog(() => runCommand('/model', ctx));
    expect(lines.some((l) => l.includes('current model: deepseek-chat'))).toBe(true);
    expect(lines.some((l) => l.includes('[1] deepseek'))).toBe(true);
    expect(lines.some((l) => l.includes('[2] siliconflow'))).toBe(true);
    expect(ctx.switchModelProfile).not.toHaveBeenCalled();
  });

  it('/model <name> matches by name and calls switchModelProfile', () => {
    const ctx = makeCtx();
    const lines = captureLog(() => runCommand('/model siliconflow', ctx));
    expect(ctx.switchModelProfile).toHaveBeenCalledTimes(1);
    const profile = ctx.switchModelProfile.mock.calls[0][0] as ModelProfile;
    expect(profile.name).toBe('siliconflow');
    expect(lines.some((l) => l.includes('model set to'))).toBe(true);
  });

  it('/model <index> matches by stable index', () => {
    const ctx = makeCtx();
    captureLog(() => runCommand('/model 2', ctx));
    const profile = ctx.switchModelProfile.mock.calls[0][0] as ModelProfile;
    expect(profile.name).toBe('siliconflow');
  });

  it('/model 1 matches deepseek', () => {
    const ctx = makeCtx();
    captureLog(() => runCommand('/model 1', ctx));
    const profile = ctx.switchModelProfile.mock.calls[0][0] as ModelProfile;
    expect(profile.name).toBe('deepseek');
  });

  it('/model 0 (out of range) prints unknown', () => {
    const ctx = makeCtx();
    const lines = captureLog(() => runCommand('/model 0', ctx));
    expect(ctx.switchModelProfile).not.toHaveBeenCalled();
    expect(lines.some((l) => l.includes('unknown model: 0'))).toBe(true);
  });

  it('/model 99 (out of range) prints unknown', () => {
    const ctx = makeCtx();
    const lines = captureLog(() => runCommand('/model 99', ctx));
    expect(ctx.switchModelProfile).not.toHaveBeenCalled();
    expect(lines.some((l) => l.includes('unknown model: 99'))).toBe(true);
  });

  it('/model unknown prints unknown', () => {
    const ctx = makeCtx();
    const lines = captureLog(() => runCommand('/model foobar', ctx));
    expect(ctx.switchModelProfile).not.toHaveBeenCalled();
    expect(lines.some((l) => l.includes('unknown model: foobar'))).toBe(true);
  });

  it('marks current profile with (current) in list', () => {
    const ctx = makeCtx({ model: 'Qwen/Qwen2.5-7B-Instruct' });
    const lines = captureLog(() => runCommand('/model', ctx));
    const siliconflowLine = lines.find((l) => l.includes('[2]') && l.includes('siliconflow'));
    expect(siliconflowLine).toBeDefined();
    expect(siliconflowLine).toContain('(current)');
  });

  it('shows (unknown profile) when model not in list', () => {
    const ctx = makeCtx({ model: 'custom-model' });
    const lines = captureLog(() => runCommand('/model', ctx));
    expect(lines.some((l) => l.includes('(unknown profile)'))).toBe(true);
  });

  it('warns when apiKeyMissing after switch', () => {
    const ctx = makeCtx({
      switchModelProfile: vi.fn(() => ({ apiKeyMissing: true })),
      apiKey: '',
    });
    const lines = captureLog(() => runCommand('/model siliconflow', ctx));
    expect(lines.some((l) => l.includes('API key not set'))).toBe(true);
    expect(lines.some((l) => l.includes('/config set apiKey'))).toBe(true);
  });

  it('confirms apiKey configured when present', () => {
    const ctx = makeCtx({
      switchModelProfile: vi.fn(() => ({ apiKeyMissing: false })),
      apiKey: 'sk-present',
    });
    const lines = captureLog(() => runCommand('/model siliconflow', ctx));
    expect(lines.some((l) => l.includes('apiKey: configured'))).toBe(true);
  });
});

describe('runCommand /config', () => {
  it('/config set apiKey <value> calls setApiKey and confirms', () => {
    const ctx = makeCtx();
    const lines = captureLog(() => runCommand('/config set apiKey sk-secret', ctx));
    expect(ctx.setApiKey).toHaveBeenCalledWith('sk-secret');
    expect(lines.some((l) => l.includes('apiKey set and saved'))).toBe(true);
  });

  it('/config set apiKey (missing value) prints usage', () => {
    const ctx = makeCtx();
    const lines = captureLog(() => runCommand('/config set apiKey', ctx));
    expect(ctx.setApiKey).not.toHaveBeenCalled();
    expect(lines.some((l) => l.includes('usage: /config set apiKey'))).toBe(true);
  });

  it('/config get apiKey shows configured when present', () => {
    const ctx = makeCtx({ apiKey: 'sk-xxx' });
    const lines = captureLog(() => runCommand('/config get apiKey', ctx));
    expect(lines.some((l) => l.includes('apiKey: configured'))).toBe(true);
  });

  it('/config get apiKey shows not set when empty', () => {
    const ctx = makeCtx({ apiKey: '' });
    const lines = captureLog(() => runCommand('/config get apiKey', ctx));
    expect(lines.some((l) => l.includes('apiKey: not set'))).toBe(true);
  });

  it('/config set <otherKey> rejects with message', () => {
    const ctx = makeCtx();
    const lines = captureLog(() => runCommand('/config set foo bar', ctx));
    expect(ctx.setApiKey).not.toHaveBeenCalled();
    expect(lines.some((l) => l.includes('only apiKey is supported'))).toBe(true);
  });

  it('/config (no subcommand) prints help', () => {
    const ctx = makeCtx();
    const lines = captureLog(() => runCommand('/config', ctx));
    expect(lines.some((l) => l.includes('/config set apiKey'))).toBe(true);
  });
});

describe('runCommand other', () => {
  it('non-slash input returns continue', () => {
    expect(runCommand('hello', makeCtx()).kind).toBe('continue');
  });

  it('/help includes /model and /config', () => {
    const lines = captureLog(() => runCommand('/help', makeCtx()));
    expect(lines.some((l) => l.includes('/model [name|index]'))).toBe(true);
    expect(lines.some((l) => l.includes('/config set'))).toBe(true);
  });
});
