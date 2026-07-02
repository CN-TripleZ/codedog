import React from 'react';
import { Box, Text } from 'ink';
import type { ConversationMessage, ToolCall } from '@codedog/core';

interface MessageListProps {
  messages: ConversationMessage[];
  streamingText: string;
  pendingToolCalls: ToolCall[];
  toolResults: Array<{ callId: string; result: string; isError: boolean }>;
}

/**
 * 对话流视图：user/assistant 消息按时间顺序紧挨着排列，无前缀，
 * 仅用颜色区分发言者，模拟人机聊天流。
 *
 * - user: 青色 (cyan)
 * - assistant: 默认前景色
 * - tool 调用/结果以缩进 + 暗色展示，附在对应 assistant 消息下
 */
export function MessageList(props: MessageListProps): React.ReactElement {
  const visible = props.messages.filter((m) => m.role !== 'system');
  return (
    <Box flexDirection="column">
      {visible.map((m, i) => {
        const prev = visible[i - 1];
        const groupedWithPrev = prev && prev.role === m.role;
        return (
          <MessageView
            key={i}
            message={m}
            toolResults={props.toolResults}
            groupedWithPrev={Boolean(groupedWithPrev)}
          />
        );
      })}
      {props.streamingText ? (
        <Box marginTop={visible.length > 0 ? 0 : 0}>
          <Text color="magenta">{props.streamingText}</Text>
        </Box>
      ) : null}
      {props.pendingToolCalls.map((tc) => (
        <Box key={tc.id} marginLeft={2}>
          <Text color="yellow">→ {tc.name}</Text>
          <Text dimColor> (running…)</Text>
        </Box>
      ))}
    </Box>
  );
}

function MessageView({
  message,
  toolResults,
  groupedWithPrev,
}: {
  message: ConversationMessage;
  toolResults: Array<{ callId: string; result: string; isError: boolean }>;
  groupedWithPrev: boolean;
}): React.ReactElement {
  if (message.role === 'user') {
    return (
      <Box marginTop={groupedWithPrev ? 0 : 1}>
        <Text color="cyan">{message.content}</Text>
      </Box>
    );
  }
  if (message.role === 'assistant') {
    return (
      <Box flexDirection="column" marginTop={groupedWithPrev ? 0 : 1}>
        {message.content ? <Text>{message.content}</Text> : null}
        {message.toolCalls?.map((tc) => {
          const result = toolResults.find((r) => r.callId === tc.id);
          return (
            <Box key={tc.id} flexDirection="column" marginLeft={2}>
              <Text color="yellow">→ {tc.name}</Text>
              <Text dimColor color={result?.isError ? 'red' : 'gray'}>
                {truncate(result?.result ?? '', 500)}
              </Text>
            </Box>
          );
        })}
      </Box>
    );
  }
  // tool role: 已在 assistant 的 toolCalls 中渲染
  return <></>;
}

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  return s.slice(0, max) + '…';
}
