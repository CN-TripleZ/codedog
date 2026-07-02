import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtempSync, rmSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { saveUserSettings } from './persist.js';
import type { UserSettings } from './index.js';

describe('saveUserSettings', () => {
  let dir: string;
  let filePath: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'codedog-persist-'));
    filePath = join(dir, 'settings.json');
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('creates file when not exist', () => {
    saveUserSettings(filePath, { env: { model: 'deepseek-chat' } });
    expect(existsSync(filePath)).toBe(true);
    const written = JSON.parse(readFileSync(filePath, 'utf-8'));
    expect(written).toEqual({ env: { model: 'deepseek-chat' } });
  });

  it('creates parent directory when not exist', () => {
    const nested = join(dir, 'nested', 'deep', 'settings.json');
    saveUserSettings(nested, { env: { apiKey: 'sk-abc' } });
    expect(existsSync(nested)).toBe(true);
  });

  it('merges into existing file, preserving other fields', () => {
    const existing: UserSettings = {
      env: { model: 'old-model', apiKey: 'sk-old' },
      permissions: { defaultAction: 'allow' },
    };
    writeFileSync(filePath, JSON.stringify(existing), 'utf-8');

    saveUserSettings(filePath, { env: { model: 'new-model' } });

    const written = JSON.parse(readFileSync(filePath, 'utf-8'));
    expect(written.env.model).toBe('new-model'); // patched
    expect(written.env.apiKey).toBe('sk-old'); // preserved
    expect(written.permissions.defaultAction).toBe('allow'); // preserved
  });

  it('preserves baseUrl when patching apiKey only', () => {
    writeFileSync(
      filePath,
      JSON.stringify({ env: { model: 'm', baseUrl: 'https://x', apiKey: 'sk-old' } }),
      'utf-8',
    );
    saveUserSettings(filePath, { env: { apiKey: 'sk-new' } });
    const written = JSON.parse(readFileSync(filePath, 'utf-8'));
    expect(written.env.apiKey).toBe('sk-new');
    expect(written.env.model).toBe('m');
    expect(written.env.baseUrl).toBe('https://x');
  });

  it('recovers from invalid JSON by starting fresh', () => {
    writeFileSync(filePath, '{not valid json', 'utf-8');
    saveUserSettings(filePath, { env: { model: 'fresh' } });
    const written = JSON.parse(readFileSync(filePath, 'utf-8'));
    expect(written).toEqual({ env: { model: 'fresh' } });
  });
});
