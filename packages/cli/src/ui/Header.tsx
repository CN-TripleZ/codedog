import React from 'react';
import { Box, Text } from 'ink';

interface HeaderProps {
  model: string;
}

/**
 * codedog 字母艺术 LOGO（4 行高）。
 *
 * 用 █ 块字符拼出 "codedog" 字样，紧凑适配终端宽度。
 */
const LOGO = ` ██████  ██   ██  ██████   ██████  ██   ██  █████
██       ██   ██ ██       ██       ██   ██ ██   ██
██       ███████ ██       ██       ███████ ███████
 ██████  ██   ██  ██████   ██████  ██   ██ ██   ██`;

/**
 * 品牌 LOGO + 标题。
 *
 * 在终端窗口顶部展示 codedog 字母艺术 LOGO 与副标题。
 */
export function Header({ model }: HeaderProps): React.ReactElement {
  return (
    <Box flexDirection="column" marginBottom={1}>
      <Box flexDirection="row">
        <Box marginRight={2} flexShrink={0}>
          <Text color="cyan">{LOGO}</Text>
        </Box>
        <Box flexDirection="column" justifyContent="center" flexShrink={0}>
          <Text bold color="cyan">
            codedog
          </Text>
          <Text dimColor>Terminal AI coding assistant</Text>
        </Box>
      </Box>
      <Text dimColor>model: {model}</Text>
    </Box>
  );
}
