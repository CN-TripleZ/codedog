import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import {
  type ResolvedSettings,
  type UserSettings,
  resolveSettings,
} from '@codedog/core';

/**
 * 加载并合并多级配置。
 *
 * 优先级（从低到高）：
 * 1. 内置默认值（DEFAULT_SETTINGS）
 * 2. ~/.codedog/settings.json（用户级）
 * 3. <project>/.codedog/settings.json（项目级）
 * 4. 环境变量（CODEDOG_API_KEY / CODEDOG_MODEL / CODEDOG_BASE_URL）
 */
export function loadSettings(projectDir = process.cwd()): ResolvedSettings {
  const userLevel = readSettingsJson(join(homedir(), '.codedog', 'settings.json'));
  const projectLevel = readSettingsJson(join(projectDir, '.codedog', 'settings.json'));
  const resolved = resolveSettings(userLevel, projectLevel);

  // 环境变量覆盖
  if (process.env.CODEDOG_API_KEY) resolved.env.apiKey = process.env.CODEDOG_API_KEY;
  if (process.env.CODEDOG_MODEL) resolved.env.model = process.env.CODEDOG_MODEL;
  if (process.env.CODEDOG_BASE_URL) resolved.env.baseUrl = process.env.CODEDOG_BASE_URL;

  return resolved;
}

function readSettingsJson(filePath: string): UserSettings | undefined {
  try {
    const text = readFileSync(filePath, 'utf-8');
    return JSON.parse(text) as UserSettings;
  } catch {
    return undefined;
  }
}
