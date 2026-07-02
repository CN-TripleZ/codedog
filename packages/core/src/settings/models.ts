/**
 * 预置模型 profile 清单。供 /model 命令展示与切换用。
 * 不进入 settings.json，只在代码里常量定义。
 */

import type { EnvConfig } from './index.js';

export interface ModelProfile {
  /** 展示名，也是 /model <name> 的匹配键 */
  name: string;
  /** API 请求体里的 model 字段 */
  model: string;
  /** OpenAI 兼容 endpoint */
  baseUrl: string;
  /** 是否需要 apiKey（Ollama 本地部署为 false，预置两项均为 true） */
  requiresApiKey: boolean;
  /** 一句话描述，列表展示用 */
  description: string;
}

export const BUILTIN_MODEL_PROFILES: ModelProfile[] = [
  {
    name: 'deepseek',
    model: 'deepseek-chat',
    baseUrl: 'https://api.deepseek.com',
    requiresApiKey: true,
    description: 'DeepSeek 官方',
  },
  {
    name: 'siliconflow',
    model: 'Qwen/Qwen2.5-7B-Instruct',
    baseUrl: 'https://api.siliconflow.cn/v1',
    requiresApiKey: true,
    description: '硅基流动免费模型',
  },
];

/**
 * 根据当前 env 的 model+baseUrl 查找匹配的预置 profile。
 * 用于根据当前激活模型反查 profile.name（per-profile apiKey 存储的键）。
 */
export function findProfileByEnv(env: Pick<EnvConfig, 'model' | 'baseUrl'>): ModelProfile | undefined {
  return BUILTIN_MODEL_PROFILES.find(
    (p) => p.model === env.model && p.baseUrl === env.baseUrl,
  );
}

/**
 * 解析当前激活模型对应的 apiKey。
 *
 * 优先从 `env.apiKeys[profile.name]` 读取（per-profile 存储），
 * 回退到 `env.apiKey`（旧版单字段，向后兼容）。
 * 若都无法识别返回空串。
 */
export function resolveActiveApiKey(env: EnvConfig): string {
  const profile = findProfileByEnv(env);
  if (profile) {
    const mapped = env.apiKeys?.[profile.name];
    if (mapped) return mapped;
  }
  return env.apiKey ?? '';
}
