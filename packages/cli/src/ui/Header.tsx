import React from 'react';
import { Box, Text } from 'ink';

interface HeaderProps {
  model: string;
}

/**
 * 品牌 LOGO：ASCII 小狗图案 + 标题。
 *
 * 小狗用金黄色，文字 "码狗 Code Dog" 跟随图案右侧。
 */
export function Header({ model }: HeaderProps): React.ReactElement {
  return (
    <Box flexDirection="column" marginBottom={1}>
      <Box flexDirection="row">
        <Box marginRight={2} flexShrink={0}>
          <Text color="yellow">{DOG_LOGO}</Text>
        </Box>
        <Box flexDirection="column" justifyContent="center" flexShrink={0}>
          <Text bold color="cyan">
            码狗 Code Dog
          </Text>
        </Box>
      </Box>
      <Text dimColor>AI 智能助手 · model: {model}</Text>
    </Box>
  );
}

/**
 * ASCII 小狗 LOGO（5 行高，不含右侧文字）。
 */
const DOG_LOGO = `   / \\__
  (    @\\___
  /         O
 /   (_____ /
/_____/   U`;
