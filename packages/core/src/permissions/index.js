/** 默认策略：只读工具 allow，写操作 ask */
export const DEFAULT_PERMISSION_POLICY = {
    rules: [
        { tool: 'Read:*', action: 'allow' },
        { tool: 'Grep:*', action: 'allow' },
        { tool: 'Glob:*', action: 'allow' },
        { tool: 'Write:*', action: 'ask' },
        { tool: 'Edit:*', action: 'ask' },
        { tool: 'Bash:*', action: 'ask' },
    ],
    defaultAction: 'ask',
};
/**
 * glob 匹配工具名。
 * 支持语法：`*` 匹配任意字符序列，`?` 匹配单字符。
 */
export function matchTool(pattern, toolName) {
    // 将 glob 转换为正则
    const regexSrc = pattern
        .replace(/[.+^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '.*')
        .replace(/\?/g, '.');
    return new RegExp(`^${regexSrc}$`).test(toolName);
}
/**
 * 求值权限：按规则顺序匹配第一个命中的 action，否则 defaultAction。
 */
export function resolvePermission(policy, toolName) {
    for (const rule of policy.rules) {
        if (matchTool(rule.tool, toolName)) {
            return rule.action;
        }
    }
    return policy.defaultAction;
}
//# sourceMappingURL=index.js.map