import type { ConversationMessage, ToolCall } from '@codedog/core';
import { randomUUID } from 'node:crypto';

/** 会话元信息（持久化部分） */
export interface SessionMeta {
  id: string;
  createdAt: number;
  updatedAt: number;
  model: string;
  cwd: string;
}

/** 会话序列化格式 */
export interface SessionSnapshot {
  meta: SessionMeta;
  messages: ConversationMessage[];
}

/**
 * 对话上下文管理。
 *
 * 维护消息序列，负责系统消息组装与 token 估算。
 * 包含会话元信息以支持持久化与 /resume。
 */
export class Conversation {
  readonly messages: ConversationMessage[] = [];
  readonly meta: SessionMeta;

  constructor(initial?: ConversationMessage[] | SessionSnapshot) {
    if (Array.isArray(initial)) {
      this.messages.push(...initial);
      const now = Date.now();
      this.meta = {
        id: randomUUID(),
        createdAt: now,
        updatedAt: now,
        model: '',
        cwd: '',
      };
    } else if (initial && 'meta' in initial) {
      this.messages.push(...initial.messages);
      this.meta = { ...initial.meta };
    } else {
      const now = Date.now();
      this.meta = {
        id: randomUUID(),
        createdAt: now,
        updatedAt: now,
        model: '',
        cwd: '',
      };
    }
  }

  /** 设置 model 与 cwd（首次运行时调用） */
  initMeta(model: string, cwd: string): void {
    if (!this.meta.model) this.meta.model = model;
    if (!this.meta.cwd) this.meta.cwd = cwd;
  }

  appendSystem(text: string): void {
    this.messages.push({ role: 'system', content: text });
    this.touch();
  }

  appendUser(text: string): void {
    this.messages.push({ role: 'user', content: text });
    this.touch();
  }

  appendAssistant(content: string, toolCalls?: ToolCall[]): void {
    this.messages.push({ role: 'assistant', content, toolCalls });
    this.touch();
  }

  appendToolResult(callId: string, result: string): void {
    this.messages.push({ role: 'tool', content: result, toolCallId: callId });
    this.touch();
  }

  /** 序列化为可持久化快照 */
  toJSON(): SessionSnapshot {
    return {
      meta: { ...this.meta },
      messages: this.messages.map((m) => ({ ...m })),
    };
  }

  /** 从快照恢复 */
  static fromJSON(snapshot: SessionSnapshot): Conversation {
    return new Conversation(snapshot);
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

  private touch(): void {
    this.meta.updatedAt = Date.now();
  }
}
