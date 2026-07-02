import type { JsonSchema, ToolContext, ToolResult } from '../types/index.js';
/**
 * 工具定义协议。所有内置工具与未来用户自定义工具都遵循此接口。
 */
export interface ToolDefinition<TParams = unknown, TResult = unknown> {
    /** 全局唯一工具名，如 "Read"、"Bash" */
    name: string;
    /** 给 LLM 的描述 */
    description: string;
    /** 参数 JSON Schema */
    inputSchema: JsonSchema;
    /** 执行函数（由 @codedog/cli 实现具体 IO） */
    execute(params: TParams, ctx: ToolContext): Promise<ToolResult<TResult>>;
}
/**
 * 将 ToolDefinition 转换为 OpenAI function-calling 格式。
 */
export declare function toFunctionSpec(tool: ToolDefinition): {
    type: "function";
    function: {
        name: string;
        description: string;
        parameters: JsonSchema;
    };
};
//# sourceMappingURL=index.d.ts.map