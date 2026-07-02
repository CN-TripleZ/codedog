import React from 'react';
import { Box, Text } from 'ink';
import type { ToolCall } from '@codedog/core';

interface ToolConfirmProps {
  toolCall: ToolCall;
  onAllow: () => void;
  onDeny: () => void;
}

/**
 * 工具执行确认弹窗。等待 y/n 键。
 */
export function ToolConfirm(props: ToolConfirmProps): React.ReactElement {
  React.useEffect(() => {
    const onData = (data: Buffer) => {
      const c = data.toString('utf-8').toLowerCase();
      if (c === 'y' || c === '\r') props.onAllow();
      else if (c === 'n' || c === '\x1b') props.onDeny();
    };
    process.stdin.on('data', onData);
    return () => {
      process.stdin.off('data', onData);
    };
  }, [props]);

  return (
    <Box flexDirection="column" marginTop={1}>
      <Text color="yellow">允许执行工具 {props.toolCall.name}?</Text>
      <Text dimColor>{JSON.stringify(props.toolCall.arguments).slice(0, 200)}</Text>
      <Text>[y] 允许 · [n] 拒绝</Text>
    </Box>
  );
}
