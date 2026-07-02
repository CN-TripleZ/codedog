import React from 'react';
import { render, Box, Text } from 'ink';

export function App(): React.ReactElement {
  return (
    <Box flexDirection="column">
      <Text bold color="cyan">
        codedog
      </Text>
      <Text dimColor>Terminal-native AI coding assistant</Text>
      <Text> </Text>
      <Text>Scaffold ready. Interactive loop pending implementation.</Text>
    </Box>
  );
}

export function main(): void {
  render(React.createElement(App));
}
