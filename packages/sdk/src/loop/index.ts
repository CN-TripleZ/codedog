import type { EnvConfig, ToolCall } from '@codedog/core';
import { type ChatChunk, streamChat } from '../client/index.js';
import type { Conversation } from '../conversation/index.js';
import type { ToolRegistry } from '../tools/index.js';

/** Agent 循环事件 */
export type AgentEvent =
  | { type: 'text'; delta: string }
  | { type: 'tool_call_start'; toolCall: ToolCall }
  | { type: 'tool_call_result'; toolCall: ToolCall; result: string; isError: boolean }
  | { type: 'done' };

/** Agent 循环选项 */
export interface AgentLoopOptions {
  env: EnvConfig;
  conversation: Conversation;
  tools: ToolRegistry;
  signal: AbortSignal;
  /** 工具执行前的权限确认回调，返回 true 表示允许执行 */
  onToolCall?: (toolCall: ToolCall) => Promise<boolean>;
}

/**
 * Agent 执行循环。
 *
 * 1. 调用 streamChat（带 tools）
 * 2. 流式输出 text delta
 * 3. 若有 tool_calls：权限确认 → 执行 → 回填 → 继续循环
 * 4. 否则结束
 */
export async function* runAgentLoop(opts: AgentLoopOptions): AsyncIterable<AgentEvent> {
  const { env, conversation, tools, signal } = opts;
  const MAX_ITERATIONS = 20;

  for (let i = 0; i < MAX_ITERATIONS; i++) {
    if (signal.aborted) return;

    let textBuffer = '';
    const toolCalls: ToolCall[] = [];

    for await (const chunk of streamChat(env, {
      model: env.model,
      messages: conversation.toApiMessages() as never,
      tools: tools.toFunctionSpecs(),
      signal,
    })) {
      if (chunk.type === 'text') {
        textBuffer += chunk.delta;
        yield { type: 'text', delta: chunk.delta };
      } else if (chunk.type === 'tool_call') {
        toolCalls.push(chunk.toolCall);
      }
      // done chunk: break inner loop
      if (chunk.type === 'done') break;
    }

    // 记录 assistant 消息（含 tool_calls）
    conversation.appendAssistant(textBuffer, toolCalls.length ? toolCalls : undefined);

    if (toolCalls.length === 0) {
      yield { type: 'done' };
      return;
    }

    // 执行所有工具调用
    for (const toolCall of toolCalls) {
      yield { type: 'tool_call_start', toolCall };

      const tool = tools.get(toolCall.name);
      if (!tool) {
        const errMsg = `Tool not found: ${toolCall.name}`;
        conversation.appendToolResult(toolCall.id, JSON.stringify({ error: errMsg }));
        yield {
          type: 'tool_call_result',
          toolCall,
          result: errMsg,
          isError: true,
        };
        continue;
      }

      // 权限确认
      const allowed = opts.onToolCall ? await opts.onToolCall(toolCall) : true;
      if (!allowed) {
        const msg = 'Permission denied by user';
        conversation.appendToolResult(toolCall.id, JSON.stringify({ error: msg }));
        yield {
          type: 'tool_call_result',
          toolCall,
          result: msg,
          isError: true,
        };
        continue;
      }

      // 执行
      try {
        const result = await tool.execute(toolCall.arguments, {
          workingDirectory: process.cwd(),
          permission: 'allow',
          abortSignal: signal,
        });
        const resultStr = result.ok ? JSON.stringify(result.data) : JSON.stringify({ error: result.error });
        conversation.appendToolResult(toolCall.id, resultStr);
        yield {
          type: 'tool_call_result',
          toolCall,
          result: resultStr,
          isError: !result.ok,
        };
      } catch (err) {
        const errMsg = err instanceof Error ? err.message : String(err);
        conversation.appendToolResult(toolCall.id, JSON.stringify({ error: errMsg }));
        yield {
          type: 'tool_call_result',
          toolCall,
          result: errMsg,
          isError: true,
        };
      }
    }
    // 继续下一轮迭代，让 LLM 看到工具结果
  }

  // 超过最大迭代次数
  yield { type: 'done' };
}
