import React from 'react';
import { Box, Text } from 'ink';

/** 状态面板展示的字段。 */
export interface StatusFields {
  model: string;
  cwd: string;
  branch: string;
  messageCount: number;
}

const WIDE_THRESHOLD = 90;

function terminalWidth(): number {
  return process.stdout.columns ?? WIDE_THRESHOLD;
}

/**
 * 状态面板：宽屏并排面板，窄屏堆叠 inline 文本。
 *
 * - 宽屏（≥ 90 列）：使用 ink `<Box borderStyle="single">` 包裹 4 个字段。
 * - 窄屏：压缩为 2 行 inline 文本，用 ` · ` 分隔。
 */
export function StatusPanel({
  fields,
  wide,
}: {
  fields: StatusFields;
  wide?: boolean;
}): React.ReactElement {
  const isWide = wide ?? terminalWidth() >= WIDE_THRESHOLD;

  if (isWide) {
    return <WidePanel fields={fields} />;
  }
  return <NarrowPanel fields={fields} />;
}

function WidePanel({ fields }: { fields: StatusFields }): React.ReactElement {
  return (
    <Box flexDirection="column" borderStyle="single" borderColor="dimColor" paddingX={1} flexShrink={0}>
      <Field name="model" value={fields.model} />
      <Field name="cwd" value={fields.cwd} />
      <Field name="branch" value={fields.branch} />
      <Field name="msgs" value={String(fields.messageCount)} />
    </Box>
  );
}

function Field({ name, value }: { name: string; value: string }): React.ReactElement {
  return (
    <Box>
      <Text dimColor>{name.padEnd(7)}</Text>
      <Text color="cyan">{value}</Text>
    </Box>
  );
}

function NarrowPanel({ fields }: { fields: StatusFields }): React.ReactElement {
  return (
    <Box flexDirection="column" flexShrink={0}>
      <Text dimColor>
        <Text dimColor>model: </Text>
        <Text color="cyan">{fields.model}</Text>
        <Text dimColor> · cwd: </Text>
        <Text color="cyan">{fields.cwd}</Text>
      </Text>
      <Text dimColor>
        <Text dimColor>branch: </Text>
        <Text color="cyan">{fields.branch}</Text>
        <Text dimColor> · msgs: </Text>
        <Text color="cyan">{String(fields.messageCount)}</Text>
      </Text>
    </Box>
  );
}
