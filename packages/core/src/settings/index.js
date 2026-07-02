/** 内置默认值 */
export const DEFAULT_SETTINGS = {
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
export function deepMerge(base, override) {
    if (override === undefined || override === null)
        return base;
    if (typeof base !== 'object' || typeof override !== 'object') {
        return override;
    }
    if (Array.isArray(base) || Array.isArray(override)) {
        return (Array.isArray(override) ? override : base);
    }
    const result = { ...base };
    for (const [key, value] of Object.entries(override)) {
        result[key] = value === undefined ? (result[key] ?? value) : deepMerge(result[key], value);
    }
    return result;
}
/**
 * 多级配置合并：默认 → 用户级 → 项目级。
 */
export function resolveSettings(userLevel, projectLevel) {
    const merged = deepMerge(DEFAULT_SETTINGS, deepMerge(userLevel ?? {}, projectLevel ?? {}));
    return merged;
}
//# sourceMappingURL=index.js.map