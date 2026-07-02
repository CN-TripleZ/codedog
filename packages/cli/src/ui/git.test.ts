import { describe, it, expect } from 'vitest';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { mkdtempSync, rmSync } from 'node:fs';
import { readGitBranch } from './git.js';

describe('readGitBranch', () => {
  it('returns (no-git) in a non-git directory', () => {
    const dir = mkdtempSync(join(tmpdir(), 'codedog-nogit-'));
    try {
      const branch = readGitBranch(dir);
      expect(branch).toBe('(no-git)');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('returns (no-git) for a non-existent path', () => {
    expect(readGitBranch(join(tmpdir(), 'codedog-does-not-exist-xyz'))).toBe(
      '(no-git)',
    );
  });
});
