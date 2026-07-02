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
export declare const DEFAULT_PERMISSION_POLICY: PermissionPolicy;
/**
 * glob 匹配工具名。
 * 支持语法：`*` 匹配任意字符序列，`?` 匹配单字符。
 */
export declare function matchTool(pattern: string, toolName: string): boolean;
/**
 * 求值权限：按规则顺序匹配第一个命中的 action，否则 defaultAction。
 */
export declare function resolvePermission(policy: PermissionPolicy, toolName: string): PermissionAction;
//# sourceMappingURL=index.d.ts.map