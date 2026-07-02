import React from 'react';
import { Box, Text } from 'ink';

interface HeaderProps {
  model: string;
}

/**
 * 品牌 LOGO：code dog 文字 + 中文码狗。
 *
 * 三行结构：
 * - 第 1 行：英文 "code dog"（cyan 粗体）
 * - 第 2 行：中文 "码狗"（cyan）
 * - 第 3 行：副标题（dimColor）
 */
export function Header({ model }: HeaderProps): React.ReactElement {
  return (
    <Box flexDirection="column" marginBottom={1}>
      <Text bold color="cyan">
        code dog
      </Text>
      <Text color="cyan">码狗</Text>
      <Text dimColor>Terminal AI coding assistant</Text>
      <Text dimColor>model: {model}</Text>
    </Box>
  );
}
