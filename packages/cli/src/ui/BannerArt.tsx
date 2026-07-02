import React, { useEffect, useMemo } from 'react';
import { Box, Text } from 'ink';
import type { BannerVariant } from './bannerVariants.js';
import { useReveal } from './useReveal.js';

/**
 * ASCII 图案 + 开场逐行动画。
 *
 * 通过 `useReveal` 逐行展开 `variant.art`。动画完成后 `onDone` 被调用，
 * 由容器决定何时淡入状态面板。
 */
export function BannerArt({
  variant,
  onDone,
}: {
  variant: BannerVariant;
  onDone?: () => void;
}): React.ReactElement {
  const lines = useMemo(() => variant.art.split('\n'), [variant]);
  const { visibleLines, done } = useReveal(lines.length);

  useEffect(() => {
    if (done) onDone?.();
  }, [done, onDone]);

  return (
    <Box flexDirection="column" flexShrink={0}>
      {lines.slice(0, visibleLines).map((line, i) => (
        <Text key={i} color="yellow">
          {line}
        </Text>
      ))}
    </Box>
  );
}
