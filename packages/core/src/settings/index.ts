import type { PermissionPolicy } from '../permissions/index.js';

export * from './models.js';
export * from './persist.js';

/** 模型/API 环境配置 */
export interface EnvConfig {
  model: string;
  baseUrl: string;
  /** 当前激活的 apiKey（运行时使用；持久化时由 apiKeys 映射按 profile 存） */
  apiKey: string;
  /** 按 profile name 分开存储的 apiKey 映射（per-model 独立配置） */
  apiKeys?: Record<string, string>;
}

/** 用户级 settings.json 结构 */
export interface UserSettings {
  env?: Partial<EnvConfig>;
  permissions?: Partial<PermissionPolicy>;
  skills?: { extraPaths?: string[] };
}

/** 合并后的最终配置 */
export interface ResolvedSettings {
  env: EnvConfig;
  permissions: PermissionPolicy;
  skills: { extraPaths: string[] };
}

/** 内置默认值 */
export const DEFAULT_SETTINGS: ResolvedSettings = {
  env: {
    model: 'deepseek-chat',
    baseUrl: 'https://api.deepseek.com',
    apiKey: '',
  },
  permissions: {
    rules: [],
    defaultAction: 'ask',
  },
  skills: {
    extraPaths: [],
  },
};

/**
 * 深度合并两个对象。
 * - 对象：递归合并
 * - 数组：后者覆盖前者（不拼接）
 * - 基本类型：后者覆盖前者
 * - undefined：不覆盖
 */
export function deepMerge<T>(base: T, override: unknown): T {
  if (override === undefined || override === null) return base;
  if (typeof base !== 'object' || typeof override !== 'object') {
    return override as T;
  }
  if (Array.isArray(base) || Array.isArray(override)) {
    return (Array.isArray(override) ? override : base) as T;
  }
  const result: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [key, value] of Object.entries(override as Record<string, unknown>)) {
    result[key] = value === undefined ? (result[key] ?? value) : deepMerge(result[key], value);
  }
  return result as T;
}

/**
 * 多级配置合并：默认 → 用户级 → 项目级。
 */
export function resolveSettings(
  userLevel?: UserSettings,
  projectLevel?: UserSettings,
): ResolvedSettings {
  const merged = deepMerge(
    DEFAULT_SETTINGS,
    deepMerge(userLevel ?? {}, projectLevel ?? {}),
  );
  return merged;
}
