import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { ToolDefinition } from '@codedog/core';

/**
 * Glob 工具：按文件名模式匹配文件。
 *
 * 实现简单 glob → 正则转换，支持 * ? ** 等。
 */
export const globTool: ToolDefinition<
  { pattern: string; path?: string },
  { files: string[] }
> = {
  name: 'Glob',
  description: 'Find files by name pattern. Supports * ** ? wildcards.',
  inputSchema: {
    type: 'object',
    properties: {
      pattern: { type: 'string', description: 'Glob pattern, e.g. "**/*.ts"' },
      path: { type: 'string', description: 'Base directory (default: cwd)' },
    },
    required: ['pattern'],
  },
  async execute(params, ctx) {
    const basePath = params.path ?? ctx.workingDirectory;
    const files: string[] = [];
    const re = globToRegex(params.pattern);
    await walk(basePath, '', 0, re, files, ctx.abortSignal);
    return { ok: true, data: { files: files.slice(0, 1000) } };
  },
};

function globToRegex(pattern: string): RegExp {
  // 转义正则元字符，然后转换 glob 语法
  const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  const converted = escaped
    .replace(/\*\*/g, '{{GLOBSTAR}}')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '[^/]')
    .replace(/\{\{GLOBSTAR\}\}/g, '.*');
  return new RegExp(`^${converted}$`);
}

async function walk(
  root: string,
  relDir: string,
  depth: number,
  patternRe: RegExp,
  out: string[],
  signal: AbortSignal,
): Promise<void> {
  if (depth > 10 || out.length >= 1000 || signal.aborted) return;
  const absDir = relDir ? join(root, relDir) : root;
  let entries;
  try {
    entries = await readdir(absDir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const ent of entries) {
    if (signal.aborted) return;
    if (ent.name.startsWith('.') || ent.name === 'node_modules' || ent.name === 'dist') continue;
    const relPath = relDir ? `${relDir}/${ent.name}` : ent.name;
    if (ent.isDirectory()) {
      await walk(root, relPath, depth + 1, patternRe, out, signal);
    } else if (ent.isFile()) {
      if (patternRe.test(relPath)) out.push(relPath);
    }
  }
}
