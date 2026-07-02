import { readdir } from 'node:fs/promises';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { spawn } from 'node:child_process';
import type { ToolDefinition } from '@codedog/core';

/**
 * Grep 工具：基于 ripgrep 的内容搜索。
 *
 * 如果系统未安装 rg，降级到内置的文件遍历 + 正则匹配。
 */
export const grepTool: ToolDefinition<
  { pattern: string; path?: string; glob?: string; output_mode?: 'content' | 'files_with_matches' | 'count' },
  { matches: string[] }
> = {
  name: 'Grep',
  description:
    'Search file contents with regex. Uses ripgrep if available, falls back to built-in walker.',
  inputSchema: {
    type: 'object',
    properties: {
      pattern: { type: 'string', description: 'Regex pattern' },
      path: { type: 'string', description: 'Directory to search (default: cwd)' },
      glob: { type: 'string', description: 'File glob filter, e.g. "*.ts"' },
      output_mode: {
        type: 'string',
        enum: ['content', 'files_with_matches', 'count'],
        description: 'Output mode (default: files_with_matches)',
      },
    },
    required: ['pattern'],
  },
  async execute(params, ctx) {
    const searchPath = params.path
      ? isAbsolute(params.path)
        ? params.path
        : resolve(ctx.workingDirectory, params.path)
      : ctx.workingDirectory;
    const mode = params.output_mode ?? 'files_with_matches';
    try {
      const result = await runRipgrep(params.pattern, searchPath, params.glob, mode, ctx.abortSignal);
      return { ok: true, data: { matches: result } };
    } catch {
      // rg 不可用或出错，降级
      const matches = await fallbackGrep(params.pattern, searchPath, params.glob, mode);
      return { ok: true, data: { matches } };
    }
  },
};

function runRipgrep(
  pattern: string,
  path: string,
  glob: string | undefined,
  mode: string,
  signal: AbortSignal,
): Promise<string[]> {
  return new Promise((resolveP, rejectP) => {
    const args = ['--line-number', '--color=never'];
    if (mode === 'files_with_matches') args.push('-l');
    if (mode === 'count') args.push('-c');
    if (glob) args.push('-g', glob);
    args.push(pattern, path);
    const proc = spawn('rg', args, { signal });
    const chunks: Buffer[] = [];
    const errChunks: Buffer[] = [];
    proc.stdout.on('data', (c) => chunks.push(c as Buffer));
    proc.stderr.on('data', (c) => errChunks.push(c as Buffer));
    proc.on('error', rejectP);
    proc.on('close', (code) => {
      if (code !== 0 && code !== 1) {
        rejectP(new Error(`rg exited ${code}: ${Buffer.concat(errChunks).toString()}`));
        return;
      }
      const text = Buffer.concat(chunks).toString('utf-8').trim();
      resolveP(text ? text.split('\n') : []);
    });
  });
}

async function fallbackGrep(
  pattern: string,
  path: string,
  glob: string | undefined,
  mode: string,
): Promise<string[]> {
  const regex = new RegExp(pattern);
  const results: string[] = [];
  const globRe = glob ? new RegExp(glob.replace(/\./g, '\\.').replace(/\*/g, '.*')) : null;
  async function walk(dir: string, depth: number): Promise<void> {
    if (depth > 8 || results.length > 500) return;
    let entries;
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const ent of entries) {
      if (ent.name.startsWith('.') || ent.name === 'node_modules') continue;
      const full = join(dir, ent.name);
      if (ent.isDirectory()) {
        await walk(full, depth + 1);
      } else if (ent.isFile()) {
        if (globRe && !globRe.test(ent.name)) continue;
        try {
          const { readFile } = await import('node:fs/promises');
          const content = await readFile(full, 'utf-8');
          const lines = content.split('\n');
          for (let i = 0; i < lines.length; i++) {
            if (regex.test(lines[i])) {
              if (mode === 'files_with_matches') {
                results.push(full);
                break;
              } else if (mode === 'content') {
                results.push(`${full}:${i + 1}:${lines[i]}`);
              } else {
                results.push(full);
                break;
              }
            }
          }
        } catch {
          // ignore unreadable files
        }
      }
    }
  }
  await walk(path, 0);
  return results;
}
