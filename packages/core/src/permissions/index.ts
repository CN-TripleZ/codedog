import type { PermissionAction } from '../types/index.js';

/** 单条权限规则 */
export interface PermissionRule {
  /** glob 匹配工具名，如 "Bash:*"、"Read:*" */
  tool: string;
  action: PermissionAction;
}

/** 权限策略 */
export interface PermissionPolicy {
  rules: PermissionRule[];
  defaultAction: PermissionAction;
}

/** 默认策略：只读工具 allow，写操作 ask */
export const DEFAULT_PERMISSION_POLICY: PermissionPolicy = {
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
export function matchTool(pattern: string, toolName: string): boolean {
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
export function resolvePermission(
  policy: PermissionPolicy,
  toolName: string,
): PermissionAction {
  for (const rule of policy.rules) {
    if (matchTool(rule.tool, toolName)) {
      return rule.action;
    }
  }
  return policy.defaultAction;
}
