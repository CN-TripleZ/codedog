import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { type UserSettings, deepMerge } from './index.js';

/**
 * 把 patch 深合并到现有 settings.json 并回写。
 * - 现有文件不存在或 JSON 非法时从空对象开始
 * - 自动创建父目录
 * - patch 类型为 UserSettings，允许只给部分字段（深合并保留其它字段）
 */
export function saveUserSettings(filePath: string, patch: UserSettings): void {
  let current: UserSettings = {};
  try {
    current = JSON.parse(readFileSync(filePath, 'utf-8')) as UserSettings;
  } catch {
    /* file not exist or invalid, start from empty */
  }
  const merged = deepMerge(current, patch);
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, JSON.stringify(merged, null, 2) + '\n', 'utf-8');
}
