import type { Skill, SkillSource } from '../types/index.js';

/** Skill 扫描路径配置（优先级从高到低） */
export const SKILL_SCAN_PATHS: Array<{ source: SkillSource; subPath: string }> = [
  { source: 'project', subPath: '.codedog/skills' },
  { source: 'agents-project', subPath: '.agents/skills' },
  { source: 'user', subPath: '.codedog/skills' },
  { source: 'agents-user', subPath: '.agents/skills' },
];

/**
 * 解析 Skill 文件的 frontmatter（YAML）和正文（Markdown）。
 *
 * 格式：
 * ```
 * ---
 * name: my-skill
 * description: 描述
 * trigger: keyword
 * ---
 * Skill 正文
 * ```
 *
 * 注：这是一个纯字符串处理函数，不读取文件系统。
 * 文件读取由调用方完成（在 @codedog/cli 中）。
 */
export function parseSkill(
  content: string,
  filePath: string,
  source: SkillSource,
): Skill | null {
  const match = content.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!match) return null;
  const [, frontmatter, body] = match;
  const meta = parseFrontmatter(frontmatter);
  if (!meta.name || !meta.description) return null;
  return {
    name: meta.name,
    description: meta.description,
    trigger: meta.trigger,
    content: body.trim(),
    source,
    filePath,
  };
}

/** 简易 YAML frontmatter 解析（仅支持 key: value） */
function parseFrontmatter(yaml: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const line of yaml.split('\n')) {
    const m = line.match(/^(\w+):\s*(.*)$/);
    if (m) result[m[1]] = m[2].trim();
  }
  return result;
}

/**
 * 按优先级去重：同名 skill 保留优先级高者。
 * SKILL_SCAN_PATHS 顺序即优先级顺序。
 */
export function deduplicateSkills(skills: Skill[]): Skill[] {
  const seen = new Map<string, Skill>();
  for (const skill of skills) {
    const existing = seen.get(skill.name);
    if (!existing) {
      seen.set(skill.name, skill);
      continue;
    }
    // 比较 source 在 SKILL_SCAN_PATHS 中的位置
    const aIdx = SKILL_SCAN_PATHS.findIndex((p) => p.source === skill.source);
    const bIdx = SKILL_SCAN_PATHS.findIndex((p) => p.source === existing.source);
    if (aIdx < bIdx) seen.set(skill.name, skill);
  }
  return Array.from(seen.values());
}
