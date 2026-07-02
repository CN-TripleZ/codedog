import React from 'react';
import { Box, Text } from 'ink';

interface HeaderProps {
  model: string;
}

/**
 * 品牌 LOGO（ASCII art 小狗）+ 标题。
 *
 * 在终端窗口顶部展示 codedog 品牌形象。
 */
export function Header({ model }: HeaderProps): React.ReactElement {
  return (
    <Box flexDirection="column" marginBottom={1}>
      <Box flexDirection="row">
        <Box marginRight={1}>
          <Text color="cyan">{LOGO}</Text>
        </Box>
        <Box flexDirection="column" justifyContent="center">
          <Text bold color="cyan">
            codedog
          </Text>
          <Text dimColor>Terminal-native AI coding assistant</Text>
        </Box>
      </Box>
      <Text dimColor>model: {model}</Text>
    </Box>
  );
}

/**
 * ASCII art 小狗 LOGO（6 行高）。
 *
 * 设计要点：
 * - 对称、紧凑，适合终端宽度
 * - 用 █ 块字符增强视觉重量感
 * - 保持 6 行高度避免占用过多垂直空间
 */
const LOGO = `   ██████
  ██░░░░██
 ██░░░░░░██   ░░░░░░░░░
 ██░░█░░░░██  ░░░░░░░░░░░
  ██░░█░░██   ░░░░░░░░░
   ██████`;
