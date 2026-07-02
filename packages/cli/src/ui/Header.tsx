import React, { useState } from 'react';
import { Box, Text } from 'ink';
import { pickVariant } from './bannerVariants.js';
import { BannerArt } from './BannerArt.js';
import { BrandTitle } from './BrandTitle.js';
import { type StatusFields } from './StatusPanel.js';

export interface HeaderProps extends StatusFields {}

const VERSION = '0.1.0';

/**
 * 顶部头部：参考 Claude Code 风格的圆角边框盒子。
 *
 * 外层使用 `borderStyle="round"` 包裹，内部分两层：
 * 1. 标题行：`codedog v{VERSION}` 居左，右侧填充 ─ 到边框宽度
 * 2. 内容区：左右两栏
 *    - 左栏：Welcome 文案 + ASCII art + 模型/路径
 *    - 右栏：Tips 面板（入门提示）
 *
 * 由 `BannerArt` 负责逐行展开动画，完成后淡入内容区。
 * 动画落定后进入静态，后续字段刷新不重播动画。
 */
export function Header(props: HeaderProps): React.ReactElement {
  const [variant] = useState(pickVariant);
  const [revealed, setRevealed] = useState(false);

  return (
    <Box flexDirection="column" marginBottom={1}>
      <Box
        flexDirection="column"
        borderStyle="round"
        borderColor="cyan"
        paddingX={1}
      >
        {/* 标题行 */}
        <Box>
          <Text color="cyan" bold>
            codedog
          </Text>
          <Text dimColor> v{VERSION} </Text>
          <Text dimColor>─</Text>
        </Box>
        {/* 内容区：左右两栏 */}
        <Box flexDirection="row" alignItems="flex-start" gap={4}>
          {/* 左栏：Welcome + ASCII art + 模型/路径 */}
          <Box flexDirection="column" flexShrink={0}>
            <BannerArt variant={variant} onDone={() => setRevealed(true)} />
            {revealed ? <BrandTitle variant={variant} /> : null}
            {revealed ? (
              <Box flexDirection="column" marginTop={1}>
                <Text color="cyan">{props.model}</Text>
                <Text dimColor>{props.cwd}</Text>
              </Box>
            ) : null}
          </Box>
          {/* 右栏：Tips 面板 */}
          {revealed ? <TipsPanel /> : null}
        </Box>
        {!revealed ? <Text> </Text> : null}
      </Box>
    </Box>
  );
}

/** Tips 面板：入门提示，参考 Claude Code 风格 */
function TipsPanel(): React.ReactElement {
  return (
    <Box flexDirection="column" flexShrink={0}>
      <Text bold color="cyan">
        Tips for getting started
      </Text>
      <Text dimColor>Run /help to see available commands</Text>
      <Text dimColor>─────────────────────────────────</Text>
      <Text bold>What&apos;s new</Text>
      <Text dimColor>Try /model to switch model</Text>
      <Text dimColor>Try /resume to restore a session</Text>
    </Box>
  );
}
