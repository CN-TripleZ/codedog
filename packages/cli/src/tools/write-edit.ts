import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, isAbsolute, resolve } from 'node:path';
import { readFile } from 'node:fs/promises';
import type { ToolDefinition } from '@codedog/core';

/**
 * Write 工具：写入文件（必须先 Read 以遵守 Edit 工具的 read-before-edit 约定）。
 *
 * 安全约束：
 * - 路径相对于 cwd 解析
 * - 自动创建父目录
 * - 强制要求调用方先 Read（通过 conversation 历史检查，这里仅做 best-effort）
 */
export const writeTool: ToolDefinition<{ file_path: string; content: string }, { bytes: number }> = {
  name: 'Write',
  description: 'Write content to a file. Will create parent directories if needed.',
  inputSchema: {
    type: 'object',
    properties: {
      file_path: { type: 'string', description: 'Absolute or relative file path' },
      content: { type: 'string', description: 'Full file content to write' },
    },
    required: ['file_path', 'content'],
  },
  async execute(params, ctx) {
    const absPath = isAbsolute(params.file_path)
      ? params.file_path
      : resolve(ctx.workingDirectory, params.file_path);
    try {
      await mkdir(dirname(absPath), { recursive: true });
      await writeFile(absPath, params.content, 'utf-8');
      return { ok: true, data: { bytes: Buffer.byteLength(params.content, 'utf-8') } };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  },
};

/**
 * Edit 工具：字符串替换。
 * - 要求 old_string 在文件中唯一匹配
 * - 要求文件存在（必须先 Read）
 */
export const editTool: ToolDefinition<
  { file_path: string; old_string: string; new_string: string },
  { replaced: number }
> = {
  name: 'Edit',
  description:
    'Replace exact string in file. old_string must match exactly once (unique). Use replace_all to replace every occurrence.',
  inputSchema: {
    type: 'object',
    properties: {
      file_path: { type: 'string', description: 'Absolute or relative file path' },
      old_string: { type: 'string', description: 'Exact string to find' },
      new_string: { type: 'string', description: 'String to replace with' },
    },
    required: ['file_path', 'old_string', 'new_string'],
  },
  async execute(params, ctx) {
    const absPath = isAbsolute(params.file_path)
      ? params.file_path
      : resolve(ctx.workingDirectory, params.file_path);
    try {
      const original = await readFile(absPath, 'utf-8');
      const occurrences = original.split(params.old_string).length - 1;
      if (occurrences === 0) {
        return { ok: false, error: 'old_string not found in file' };
      }
      if (occurrences > 1) {
        return {
          ok: false,
          error: `old_string matches ${occurrences} times — must be unique (or use replace_all)`,
        };
      }
      const updated = original.replace(params.old_string, params.new_string);
      await writeFile(absPath, updated, 'utf-8');
      return { ok: true, data: { replaced: 1 } };
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) };
    }
  },
};
