import type { ConversationMessage, ToolCall } from '@codedog/core';

/**
 * 对话上下文管理。
 *
 * 维护消息序列，负责系统消息组装与 token 估算。
 */
export class Conversation {
  readonly messages: ConversationMessage[] = [];

  constructor(initial?: ConversationMessage[]) {
    if (initial) this.messages.push(...initial);
  }

  appendSystem(text: string): void {
    this.messages.push({ role: 'system', content: text });
  }

  appendUser(text: string): void {
    this.messages.push({ role: 'user', content: text });
  }

  appendAssistant(content: string, toolCalls?: ToolCall[]): void {
    this.messages.push({ role: 'assistant', content, toolCalls });
  }

  appendToolResult(callId: string, result: string): void {
    this.messages.push({ role: 'tool', content: result, toolCallId: callId });
  }

  /**
   * 粗略 token 估算：字符数 / 4。
   * 用于触发上下文截断策略。
   */
  estimateTokens(): number {
    return Math.ceil(
      this.messages.reduce(
        (sum, m) => sum + m.content.length + (m.toolCalls ? JSON.stringify(m.toolCalls).length : 0),
        0,
      ) / 4,
    );
  }

  /**
   * 转换为 OpenAI API 格式。
   */
  toApiMessages(): Array<Record<string, unknown>> {
    return this.messages.map((m) => {
      const obj: Record<string, unknown> = { role: m.role, content: m.content };
      if (m.toolCalls) {
        obj.tool_calls = m.toolCalls.map((tc) => ({
          id: tc.id,
          type: 'function' as const,
          function: { name: tc.name, arguments: JSON.stringify(tc.arguments) },
        }));
      }
      if (m.toolCallId) {
        obj.tool_call_id = m.toolCallId;
      }
      return obj;
    });
  }
}
