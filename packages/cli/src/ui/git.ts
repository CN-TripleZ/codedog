import { execSync } from 'node:child_process';

/**
 * 读取 `cwd` 所在 git 仓库的当前分支名。
 *
 * - 正常返回分支名（已 trim）。
 * - 分离头状态返回 `(detached)`。
 * - 非 git 仓库或执行失败返回 `(no-git)`。
 *
 * 使用同步 `execSync` 以简化启动时的一次性调用。
 */
export function readGitBranch(cwd: string): string {
  try {
    const out = execSync('git rev-parse --abbrev-ref HEAD', {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return out || '(detached)';
  } catch {
    return '(no-git)';
  }
}
