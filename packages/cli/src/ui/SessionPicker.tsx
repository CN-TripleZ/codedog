import React, { useEffect, useState } from 'react';
import { Box, Text } from 'ink';
import type { SessionEntry } from '@codedog/sdk';

interface SessionPickerProps {
  entries: SessionEntry[];
  onSelect: (entry: SessionEntry) => void;
  onCancel: () => void;
}

/**
 * 会话选择器。
 *
 * 键位：
 * - ↑/↓ 或 j/k：移动
 * - Enter：选择
 * - Esc/q：取消
 */
export function SessionPicker(props: SessionPickerProps): React.ReactElement {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const onData = (data: Buffer) => {
      const s = data.toString('utf-8');
      if (s === '\x1b[A' || s === 'k') {
        setIndex((i) => Math.max(0, i - 1));
      } else if (s === '\x1b[B' || s === 'j') {
        setIndex((i) => Math.min(props.entries.length - 1, i + 1));
      } else if (s === '\r' || s === '\n') {
        const entry = props.entries[index];
        if (entry) props.onSelect(entry);
      } else if (s === '\x1b' || s === 'q' || s === '\x03') {
        props.onCancel();
      }
    };
    process.stdin.on('data', onData);
    return () => {
      process.stdin.off('data', onData);
    };
  }, [index, props]);

  if (props.entries.length === 0) {
    return (
      <Box flexDirection="column" marginTop={1}>
        <Text color="yellow">No saved sessions found.</Text>
        <Text dimColor>press any key to return</Text>
      </Box>
    );
  }

  return (
    <Box flexDirection="column" marginTop={1}>
      <Text bold color="cyan">
        Select a session to resume:
      </Text>
      <Box flexDirection="column" marginTop={1}>
        {props.entries.map((entry, i) => (
          <Box key={entry.id}>
            <Text color={i === index ? 'cyan' : undefined}>
              {i === index ? '▸ ' : '  '}
            </Text>
            <Text color={i === index ? 'cyan' : undefined}>
              {formatTime(entry.meta.updatedAt)}
            </Text>
            <Text dimColor> · {entry.messageCount} msgs · </Text>
            <Text color={i === index ? 'white' : 'gray'}>{entry.preview}</Text>
          </Box>
        ))}
      </Box>
      <Box marginTop={1}>
        <Text dimColor>[↑↓ move] [Enter select] [Esc cancel]</Text>
      </Box>
    </Box>
  );
}

function formatTime(ts: number): string {
  const d = new Date(ts);
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
