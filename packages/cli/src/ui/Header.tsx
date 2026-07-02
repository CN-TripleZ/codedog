import React, { useState } from 'react';
import { Box, Text } from 'ink';
import { pickVariant } from './bannerVariants.js';
import { BannerArt } from './BannerArt.js';
import { BrandTitle } from './BrandTitle.js';
import { StatusPanel, type StatusFields } from './StatusPanel.js';

export interface HeaderProps extends StatusFields {}

/**
 * 顶部 Banner 容器：布局编排 + 宽度检测。
 *
 * 由 `BannerArt` 负责逐行展开动画，完成后淡入 `BrandTitle` 与 `StatusPanel`。
 * 动画落定后进入静态，后续字段刷新不重播动画。
 */
export function Header(props: HeaderProps): React.ReactElement {
  const [variant] = useState(pickVariant);
  const [revealed, setRevealed] = useState(false);

  return (
    <Box flexDirection="column" marginBottom={1}>
      <Box flexDirection="row" alignItems="flex-start" gap={2}>
        <Box flexDirection="column">
          <BannerArt variant={variant} onDone={() => setRevealed(true)} />
          {revealed ? <BrandTitle variant={variant} /> : null}
        </Box>
        {revealed ? <StatusPanel fields={props} /> : null}
      </Box>
      {!revealed ? <Text> </Text> : null}
    </Box>
  );
}
