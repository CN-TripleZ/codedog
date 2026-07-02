import React from 'react';
import { Box, Text } from 'ink';
import type { ConversationMessage, ToolCall } from '@codedog/core';

interface MessageListProps {
  messages: ConversationMessage[];
  streamingText: string;
  pendingToolCalls: ToolCall[];
  toolResults: Array<{ callId: string; result: string; isError: boolean }>;
}

export function MessageList(props: MessageListProps): React.ReactElement {
  return (
    <Box flexDirection="column">
      {props.messages
        .filter((m) => m.role !== 'system')
        .map((m, i) => (
          <MessageView key={i} message={m} toolResults={props.toolResults} />
        ))}
      {props.streamingText && (
        <Box marginBottom={1}>
          <Text color="magenta">assistant: </Text>
          <Text>{props.streamingText}</Text>
        </Box>
      )}
      {props.pendingToolCalls.map((tc) => (
        <Box key={tc.id} marginBottom={1}>
          <Text color="yellow">tool: {tc.name}</Text>
          <Text dimColor> (running…)</Text>
        </Box>
      ))}
    </Box>
  );
}

function MessageView({
  message,
  toolResults,
}: {
  message: ConversationMessage;
  toolResults: Array<{ callId: string; result: string; isError: boolean }>;
}): React.ReactElement {
  if (message.role === 'user') {
    return (
      <Box marginBottom={1}>
        <Text color="green">user: </Text>
        <Text>{message.content}</Text>
      </Box>
    );
  }
  if (message.role === 'assistant') {
    return (
      <Box flexDirection="column" marginBottom={1}>
        {message.content ? (
          <Box>
            <Text color="magenta">assistant: </Text>
            <Text>{message.content}</Text>
          </Box>
        ) : null}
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
  // tool message: 已在 assistant 的 toolCalls 中渲染，这里跳过
  return <></>;
}

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  return s.slice(0, max) + '…';
}
