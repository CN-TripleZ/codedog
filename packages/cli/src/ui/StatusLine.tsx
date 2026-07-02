import React from 'react';
import { Box, Text } from 'ink';

interface StatusLineProps {
  cwd: string;
  model: string;
  busy: boolean;
}

export function StatusLine(props: StatusLineProps): React.ReactElement {
  return (
    <Box marginTop={1}>
      <Text dimColor>
        [{props.model}] {shortenPath(props.cwd)}
        {props.busy ? ' · working' : ''}
      </Text>
    </Box>
  );
}

function shortenPath(p: string): string {
  const home = process.env.HOME;
  if (home && p.startsWith(home)) return '~' + p.slice(home.length);
  return p;
}
