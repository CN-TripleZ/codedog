import React, { useState } from 'react';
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
 * 注：Ink 的 TextInput 需额外依赖，这里手写最小实现。
 * 后续可替换为 ink-text-input。
 */
export function PromptInput(props: PromptInputProps): React.ReactElement {
  const [value, setValue] = useState('');

  React.useEffect(() => {
    const onData = (data: Buffer) => {
      const str = data.toString('utf-8');
      // Ctrl+C
      if (str === '\x03') {
        props.onExit();
        return;
      }
      // Ctrl+D
      if (str === '\x04') {
        props.onExit();
        return;
      }
      // Esc (abort)
      if (str === '\x1b' && props.busy) {
        props.onAbort();
        return;
      }
      if (props.busy) return;
      // Enter
      if (str === '\r' || str === '\n') {
        const text = value;
        setValue('');
        if (text.trim()) props.onSubmit(text);
        return;
      }
      // Backspace
      if (str === '\x7f' || str === '\x08') {
        setValue((v) => v.slice(0, -1));
        return;
      }
      // Ctrl+J (Shift+Enter 模拟)
      if (str === '\x0a') {
        setValue((v) => v + '\n');
        return;
      }
      // 普通可打印字符
      if (str >= ' ' || str === '\t') {
        setValue((v) => v + str);
      }
    };
    process.stdin.on('data', onData);
    return () => {
      process.stdin.off('data', onData);
    };
  }, [value, props]);

  return (
    <Box marginTop={1}>
      <Text color={props.busy ? 'gray' : 'cyan'}>{props.busy ? '…' : '>'} </Text>
      <Text>{value}</Text>
      <Text dimColor>█</Text>
    </Box>
  );
}
