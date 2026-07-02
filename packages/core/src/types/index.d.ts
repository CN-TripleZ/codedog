/**
 * codedog 核心类型定义
 */
/** 权限动作 */
export type PermissionAction = 'allow' | 'ask' | 'deny';
/** 工具调用请求（来自 LLM） */
export interface ToolCall {
    id: string;
    name: string;
    arguments: Record<string, unknown>;
}
/** 对话消息角色 */
export type MessageRole = 'system' | 'user' | 'assistant' | 'tool';
/** 对话消息 */
export interface ConversationMessage {
    role: MessageRole;
    content: string;
    toolCalls?: ToolCall[];
    toolCallId?: string;
}
/** 会话元信息 */
export interface SessionInfo {
    id: string;
    createdAt: number;
    updatedAt: number;
    model: string;
    messages: ConversationMessage[];
}
/** Skill 来源标签 */
export type SkillSource = 'project' | 'user' | 'agents-project' | 'agents-user';
/** Skill 对象 */
export interface Skill {
    name: string;
    description: string;
    trigger?: string;
    content: string;
    source: SkillSource;
    filePath: string;
}
/** 工具执行上下文 */
export interface ToolContext {
    workingDirectory: string;
    permission: PermissionAction;
    abortSignal: AbortSignal;
}
/** 工具执行结果 */
export type ToolResult<T = unknown> = {
    ok: true;
    data: T;
} | {
    ok: false;
    error: string;
};
/** JSON Schema 描述（简化） */
export type JsonSchema = Record<string, unknown>;
//# sourceMappingURL=index.d.ts.map