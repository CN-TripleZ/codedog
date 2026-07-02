/**
 * 将 ToolDefinition 转换为 OpenAI function-calling 格式。
 */
export function toFunctionSpec(tool) {
    return {
        type: 'function',
        function: {
            name: tool.name,
            description: tool.description,
            parameters: tool.inputSchema,
        },
    };
}
//# sourceMappingURL=index.js.map