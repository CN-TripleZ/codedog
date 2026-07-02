import React, { useEffect, useRef, useState } from 'react';
import { Box, Text } from 'ink';

interface PromptInputProps {
  busy: boolean;
  onSubmit: (text: string) => void;
  onAbort: () => void;
  onExit: () => void;
}

/**
 * 简化版输入组件：逐字符读取，Enter 提交。
 *
 * 关键：用 ref 跟踪当前输入值，避免 React setState 异步导致
 * 在同一批字符处理中读到旧 value。
 */
export function PromptInput(props: PromptInputProps): React.ReactElement {
  const [value, setValue] = useState('');
  const valueRef = useRef('');

  const updateValue = (next: string) => {
    valueRef.current = next;
    setValue(next);
  };

  useEffect(() => {
    const onData = (data: Buffer) => {
      const str = data.toString('utf-8');
      // 逐字符处理，避免多字符合并时漏检控制键
      for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        // Ctrl+C
        if (ch === '\x03') {
          props.onExit();
          return;
        }
        // Ctrl+D
        if (ch === '\x04') {
          props.onExit();
          return;
        }
        // Esc (abort) — 仅在 busy 时
        if (ch === '\x1b' && props.busy) {
          props.onAbort();
          return;
        }
        if (props.busy) continue;
        // Enter (\r 或 \n)
        if (ch === '\r' || ch === '\n') {
          const text = valueRef.current;
          updateValue('');
          if (text.trim()) props.onSubmit(text);
          return;
        }
        // Backspace
        if (ch === '\x7f' || ch === '\x08') {
          updateValue(valueRef.current.slice(0, -1));
          continue;
        }
        // Ctrl+J (Shift+Enter 模拟)
        if (ch === '\x0a') {
          updateValue(valueRef.current + '\n');
          continue;
        }
        // 普通可打印字符（含 tab）
        if (ch >= ' ' || ch === '\t') {
          updateValue(valueRef.current + ch);
        }
      }
    };
    process.stdin.on('data', onData);
    return () => {
      process.stdin.off('data', onData);
    };
  }, [props]);

  return (
    <Box marginTop={1}>
      <Text color={props.busy ? 'gray' : 'cyan'}>{props.busy ? '…' : '>'} </Text>
      <Text>{value}</Text>
      <Text dimColor>█</Text>
    </Box>
  );
}
