/**
 * 预置模型 profile 清单。供 /model 命令展示与切换用。
 * 不进入 settings.json，只在代码里常量定义。
 */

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
