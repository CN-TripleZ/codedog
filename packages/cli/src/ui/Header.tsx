import React from 'react';
import { Box, Text } from 'ink';

export function Header({ model }: { model: string }): React.ReactElement {
  return (
    <Box flexDirection="column" marginBottom={1}>
      <Text bold color="cyan">
        codedog
      </Text>
      <Text dimColor>Terminal-native AI coding assistant · model: {model}</Text>
    </Box>
  );
}
