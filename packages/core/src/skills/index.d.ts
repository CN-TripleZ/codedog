import type { Skill, SkillSource } from '../types/index.js';
/** Skill 扫描路径配置（优先级从高到低） */
export declare const SKILL_SCAN_PATHS: Array<{
    source: SkillSource;
    subPath: string;
}>;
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
export declare function parseSkill(content: string, filePath: string, source: SkillSource): Skill | null;
/**
 * 按优先级去重：同名 skill 保留优先级高者。
 * SKILL_SCAN_PATHS 顺序即优先级顺序。
 */
export declare function deduplicateSkills(skills: Skill[]): Skill[];
//# sourceMappingURL=index.d.ts.map