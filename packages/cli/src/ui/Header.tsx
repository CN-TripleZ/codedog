import React from 'react';
import { Box, Text } from 'ink';

interface HeaderProps {
  model: string;
}

/**
 * 品牌 LOGO：ASCII 小狗图案 + 标题。
 *
 * 使用用户提供的 ASCII art：
 *   / \__
 *  (    @\___     Code Dog
 *  /         O    AI 智能助手
 * /   (_____ /
 * /_____/   U
 */
export function Header({ model }: HeaderProps): React.ReactElement {
  return (
    <Box flexDirection="column" marginBottom={1}>
      <Text color="cyan">{DOG_LOGO}</Text>
      <Text dimColor>AI 智能助手 · model: {model}</Text>
    </Box>
  );
}

/**
 * ASCII 小狗 LOGO（5 行高）。
 */
const DOG_LOGO = `   / \\__
  (    @\\___     Code Dog
  /         O    AI 智能助手
 /   (_____ /
/_____/   U`;
