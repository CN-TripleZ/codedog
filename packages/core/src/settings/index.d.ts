import type { PermissionPolicy } from '../permissions/index.js';
/** 模型/API 环境配置 */
export interface EnvConfig {
    model: string;
    baseUrl: string;
    apiKey: string;
}
/** 用户级 settings.json 结构 */
export interface UserSettings {
    env?: Partial<EnvConfig>;
    permissions?: Partial<PermissionPolicy>;
    skills?: {
        extraPaths?: string[];
    };
}
/** 合并后的最终配置 */
export interface ResolvedSettings {
    env: EnvConfig;
    permissions: PermissionPolicy;
    skills: {
        extraPaths: string[];
    };
}
/** 内置默认值 */
export declare const DEFAULT_SETTINGS: ResolvedSettings;
/**
 * 深度合并两个对象。
 * - 对象：递归合并
 * - 数组：后者覆盖前者（不拼接）
 * - 基本类型：后者覆盖前者
 * - undefined：不覆盖
 */
export declare function deepMerge<T>(base: T, override: unknown): T;
/**
 * 多级配置合并：默认 → 用户级 → 项目级。
 */
export declare function resolveSettings(userLevel?: UserSettings, projectLevel?: UserSettings): ResolvedSettings;
//# sourceMappingURL=index.d.ts.map