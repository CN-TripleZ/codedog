import type { EnvConfig } from '@codedog/core';
import type { ToolCall } from '@codedog/core';

/** 聊天参数 */
export interface ChatParams {
  model: string;
  messages: Array<{
    role: 'system' | 'user' | 'assistant' | 'tool';
    content: string | null;
    tool_calls?: Array<{
      id: string;
      type: 'function';
      function: { name: string; arguments: string };
    }>;
    tool_call_id?: string;
  }>;
  tools?: Array<{
    type: 'function';
    function: { name: string; description: string; parameters: object };
  }>;
  signal?: AbortSignal;
}

/** 流式 chunk 类型 */
export type ChatChunk =
  | { type: 'text'; delta: string }
  | { type: 'tool_call'; toolCall: ToolCall }
  | { type: 'done'; finishReason: string };

/**
 * OpenAI 兼容流式客户端。
 *
 * 调用 `POST {baseUrl}/v1/chat/completions`，解析 SSE 流。
 */
export async function* streamChat(
  env: EnvConfig,
  params: ChatParams,
): AsyncIterable<ChatChunk> {
  const url = `${env.baseUrl.replace(/\/$/, '')}/v1/chat/completions`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${env.apiKey}`,
    },
    body: JSON.stringify({ ...params, stream: true }),
    signal: params.signal,
  });

  if (!res.ok || !res.body) {
    throw new Error(`Chat API error: ${res.status} ${res.statusText}`);
  }

  const decoder = new TextDecoder();
  const reader = res.body.getReader();
  let buffer = '';
  const toolCallBuffers = new Map<number, { id: string; name: string; args: string }>();

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed.startsWith('data:')) continue;
        const data = trimmed.slice(5).trim();
        if (data === '[DONE]') {
          // flush tool calls
          for (const tc of toolCallBuffers.values()) {
            yield {
              type: 'tool_call',
              toolCall: {
                id: tc.id,
                name: tc.name,
                arguments: safeParseArgs(tc.args),
              },
            };
          }
          yield { type: 'done', finishReason: 'stop' };
          return;
        }
        const json = JSON.parse(data);
        const delta = json.choices?.[0]?.delta;
        if (delta?.content) {
          yield { type: 'text', delta: delta.content };
        }
        if (delta?.tool_calls) {
          for (const tcd of delta.tool_calls) {
            const idx = tcd.index ?? 0;
            const buf = toolCallBuffers.get(idx) ?? {
              id: '',
              name: '',
              args: '',
            };
            if (tcd.id) buf.id = tcd.id;
            if (tcd.function?.name) buf.name += tcd.function.name;
            if (tcd.function?.arguments) buf.args += tcd.function.arguments;
            toolCallBuffers.set(idx, buf);
          }
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

function safeParseArgs(args: string): Record<string, unknown> {
  if (!args) return {};
  try {
    return JSON.parse(args);
  } catch {
    return { _raw: args };
  }
}
