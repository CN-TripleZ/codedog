import React, { useEffect, useState } from 'react';
import { Box, Text } from 'ink';
import { BUILTIN_MODEL_PROFILES, type ModelProfile } from '@codedog/core';

interface ModelPickerProps {
  currentModel: string;
  /** 按 profile.name 标记是否已配置 apiKey */
  apiKeyConfigured: Record<string, boolean>;
  onSelect: (profile: ModelProfile) => void;
  onCancel: () => void;
}

/**
 * 模型选择器（弹窗）。
 *
 * 选中需要 apiKey 但未配置的 profile 时，不切换，而是显示获取地址与
 * 配置命令引导用户先设置 key；按任意键返回选择列表。
 *
 * 键位：
 * - ↑/↓ 或 j/k：移动
 * - Enter：选择
 * - Esc/q：取消
 */
export function ModelPicker(props: ModelPickerProps): React.ReactElement {
  const currentIndex = BUILTIN_MODEL_PROFILES.findIndex((p) => p.model === props.currentModel);
  const [index, setIndex] = useState(currentIndex >= 0 ? currentIndex : 0);
  const [pendingGuide, setPendingGuide] = useState<ModelProfile | null>(null);

  useEffect(() => {
    const onData = (data: Buffer) => {
      const s = data.toString('utf-8');
      // 引导态：任意键返回列表
      if (pendingGuide) {
        setPendingGuide(null);
        return;
      }
      if (s === '\x1b[A' || s === 'k') {
        setIndex((i) => Math.max(0, i - 1));
      } else if (s === '\x1b[B' || s === 'j') {
        setIndex((i) => Math.min(BUILTIN_MODEL_PROFILES.length - 1, i + 1));
      } else if (s === '\r' || s === '\n') {
        const profile = BUILTIN_MODEL_PROFILES[index];
        if (!profile) return;
        const needsKey = profile.requiresApiKey && !props.apiKeyConfigured[profile.name];
        if (needsKey) {
          setPendingGuide(profile);
        } else {
          props.onSelect(profile);
        }
      } else if (s === '\x1b' || s === 'q' || s === '\x03') {
        props.onCancel();
      }
    };
    process.stdin.on('data', onData);
    return () => {
      process.stdin.off('data', onData);
    };
  }, [index, props, pendingGuide]);

  const nameWidth = Math.max(...BUILTIN_MODEL_PROFILES.map((p) => p.name.length));

  if (pendingGuide) {
    return (
      <Box flexDirection="column" marginTop={1}>
        <Text bold color="yellow">
          apiKey not configured for {pendingGuide.name}
        </Text>
        <Box flexDirection="column" marginTop={1}>
          <Text dimColor>Get one at {getKeyUrl(pendingGuide)}, then run:</Text>
          <Text color="cyan">  /config set apiKey &lt;your-key&gt;</Text>
          <Text dimColor>Or set env: CODEDOG_API_KEY=&lt;your-key&gt;</Text>
        </Box>
        <Box marginTop={1}>
          <Text dimColor>[press any key to go back]</Text>
        </Box>
      </Box>
    );
  }

  return (
    <Box flexDirection="column" marginTop={1}>
      <Text bold color="cyan">
        Select a model:
      </Text>
      <Box flexDirection="column" marginTop={1}>
        {BUILTIN_MODEL_PROFILES.map((p, i) => {
          const isCurrent = p.model === props.currentModel;
          const needsKey = p.requiresApiKey && !props.apiKeyConfigured[p.name];
          const marker = i === index ? '▸ ' : '  ';
          const color = i === index ? 'cyan' : undefined;
          return (
            <Box key={p.name}>
              <Text color={color}>{marker}</Text>
              <Text color={color}>{p.name.padEnd(nameWidth)}</Text>
              <Text dimColor> · {p.model}</Text>
              {isCurrent ? <Text color="green"> (current)</Text> : null}
              {needsKey ? <Text color="yellow"> [no apiKey]</Text> : null}
            </Box>
          );
        })}
      </Box>
      <Box marginTop={1}>
        <Text dimColor>[↑↓ move] [Enter select] [Esc cancel]</Text>
      </Box>
    </Box>
  );
}

function getKeyUrl(profile: ModelProfile): string {
  return profile.name === 'siliconflow'
    ? 'https://cloud.siliconflow.cn/'
    : 'https://platform.deepseek.com/';
}
