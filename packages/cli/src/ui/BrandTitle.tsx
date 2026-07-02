import React from 'react';
import { Box, Text } from 'ink';
import { DEFAULT_BANNER_SUBTITLE, type BannerVariant } from './bannerVariants.js';

/**
 * 品牌标题块：主标题（bold cyan）+ 副标题（dimColor）。
 */
export function BrandTitle({
  variant,
}: {
  variant: BannerVariant;
}): React.ReactElement {
  return (
    <Box flexDirection="column" flexShrink={0}>
      <Text bold color="cyan">
        {variant.title}
      </Text>
      <Text dimColor>{variant.subtitle ?? DEFAULT_BANNER_SUBTITLE}</Text>
    </Box>
  );
}
