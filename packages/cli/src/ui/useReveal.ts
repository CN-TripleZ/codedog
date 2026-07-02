import { useEffect, useState } from 'react';

/**
 * 计算给定当前可见行数和总行数时的下一步状态。
 *
 * - 若已到达总行数：返回 done。
 * - 否则返回下一行（+1），未完成。
 *
 * 纯函数，便于单元测试。
 */
export function nextRevealStep(
  visibleLines: number,
  totalLines: number,
): { visibleLines: number; done: boolean } {
  if (visibleLines >= totalLines) {
    return { visibleLines, done: true };
  }
  return { visibleLines: visibleLines + 1, done: false };
}

/**
 * 逐行展开 hook。
 *
 * `visibleLines` 从 0 递增到 `totalLines`，每次间隔 `lineDelay` 毫秒。
 * 全部展开后 `done` 置为 true。组件卸载时清理定时器。
 */
export function useReveal(
  totalLines: number,
  lineDelay = 80,
): { visibleLines: number; done: boolean } {
  const [visibleLines, setVisibleLines] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (visibleLines >= totalLines) {
      setDone(true);
      return;
    }
    const t = setTimeout(() => setVisibleLines((n) => n + 1), lineDelay);
    return () => clearTimeout(t);
  }, [visibleLines, totalLines, lineDelay]);

  return { visibleLines, done };
}
