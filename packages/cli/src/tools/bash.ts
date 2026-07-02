import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import type { ToolDefinition } from '@codedog/core';

const execAsync = promisify(exec);

/**
 * Bash 工具：执行 shell 命令。
 *
 * 安全约束：
 * - 超时 120 秒
 * - 输出截断（stdout/stderr 各 100KB）
 * - 支持 cwd 参数
 */
export const bashTool: ToolDefinition<
  { command: string; cwd?: string; timeout?: number },
  { stdout: string; stderr: string; exitCode: number }
> = {
  name: 'Bash',
  description: 'Execute a shell command. Returns stdout, stderr, and exit code.',
  inputSchema: {
    type: 'object',
    properties: {
      command: { type: 'string', description: 'Shell command to execute' },
      cwd: { type: 'string', description: 'Working directory (default: process.cwd())' },
      timeout: { type: 'number', description: 'Timeout in ms (default: 120000, max: 600000)' },
    },
    required: ['command'],
  },
  async execute(params, ctx) {
    const cwd = params.cwd ?? ctx.workingDirectory;
    const timeout = Math.min(600_000, params.timeout ?? 120_000);
    const MAX_OUTPUT = 100 * 1024;
    try {
      const { stdout, stderr } = await execAsync(params.command, {
        cwd,
        timeout,
        maxBuffer: 10 * 1024 * 1024,
        signal: ctx.abortSignal,
      });
      return {
        ok: true,
        data: {
          stdout: truncate(stdout, MAX_OUTPUT),
          stderr: truncate(stderr, MAX_OUTPUT),
          exitCode: 0,
        },
      };
    } catch (err) {
      const e = err as NodeJS.ErrnoException & {
        stdout?: string;
        stderr?: string;
        code?: number | string;
        signal?: string;
      };
      if (e.signal === 'SIGTERM' || ctx.abortSignal.aborted) {
        return { ok: false, error: 'Command aborted' };
      }
      return {
        ok: true,
        data: {
          stdout: truncate(e.stdout ?? '', MAX_OUTPUT),
          stderr: truncate(e.stderr ?? '', MAX_OUTPUT),
          exitCode: typeof e.code === 'number' ? e.code : 1,
        },
      };
    }
  },
};

function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  return s.slice(0, max) + `\n... [truncated, ${s.length - max} more bytes]`;
}
