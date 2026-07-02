import { readFile } from 'node:fs/promises';
import { isAbsolute, resolve } from 'node:path';
import type { ToolDefinition } from '@codedog/core';

/**
 * Read 工具：读取文件内容。
 *
 * 安全约束：
 * - 路径相对于 cwd 解析
 * - 拒绝读取超过 2000 行的文件（限制行数参数）
 */
export const readTool: ToolDefinition<{ file_path: string; offset?: number; limit?: number }, { content: string; lines: number }> = {
  name: 'Read',
  description: 'Read file content by path. Returns file content with line numbers.',
  inputSchema: {
    type: 'object',
    properties: {
      file_path: { type: 'string', description: 'Absolute or relative file path' },
      offset: { type: 'number', description: 'Start line (1-based, default 1)' },
      limit: { type: 'number', description: 'Max lines to read (default 2000)' },
    },
    required: ['file_path'],
  },
  async execute(params, ctx) {
    const absPath = isAbsolute(params.file_path)
      ? params.file_path
      : resolve(ctx.workingDirectory, params.file_path);
    try {
      const content = await readFile(absPath, 'utf-8');
      const offset = Math.max(1, params.offset ?? 1);
      const limit = Math.min(2000, params.limit ?? 2000);
      const allLines = content.split('\n');
      const sliced = allLines.slice(offset - 1, offset - 1 + limit);
      const numbered = sliced.map((line, i) => `${offset + i}\t${line}`).join('\n');
      return { ok: true, data: { content: numbered, lines: sliced.length } };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  },
};
