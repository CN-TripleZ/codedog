import React from 'react';
import { Box, Text } from 'ink';

interface HeaderProps {
  model: string;
}

/**
 * ASCII 艺术字体 LOGO。
 *
 * "code dog" 用 block 字体（6 行高），
 * "码狗" 用 block 字体（5 行高）。
 */
export function Header({ model }: HeaderProps): React.ReactElement {
  return (
    <Box flexDirection="column" marginBottom={1}>
      <Text color="cyan">{CODE_DOG_LOGO}</Text>
      <Text color="cyan">{MA_GOU_LOGO}</Text>
      <Text dimColor>Terminal AI coding assistant · model: {model}</Text>
    </Box>
  );
}

/**
 * "code dog" ASCII block 字体（6 行高）。
 *
 * 字符宽度：c(6) o(6) d(6) e(5) (1) d(6) o(6) g(6) = 48
 */
const CODE_DOG_LOGO = ` █████  █████  █████   ███  █████  █████
██   ██ ██  ██ ██  ██ █  █ ██  ██ ██  ██
██      ██  ██ ██  ██ █  █ ██  ██ ██  ██
██      ██████ ██████ █  █ ██████ ██████
██   ██ ██  ██ ██  ██ █  █ ██  ██ ██  ██
 █████  ██  ██ ██  ██  ███  █████  ██  ██`;

/**
 * "码狗" ASCII block 字体（6 行高）。
 *
 * 用双字节字符的方块组合拼出中文。
 */
const MA_GOU_LOGO = ` ██████   ██████
██    ██ ██    ██
██ █  ██ ██    ██
██ █████ ██    ██
██ █  ██ ██    ██
 ██████   ██████`;
