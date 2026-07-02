import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { ConversationMessage } from '@codedog/core';
import type { SessionSnapshot } from '../conversation/index.js';

/**
 * 会话磁盘持久化。
 *
 * 存储路径：`~/.codedog/sessions/<id>.json`
 *
 * 文件名格式：`<timestamp>-<shortId>.json`，便于按时间排序浏览。
 */
export class SessionStore {
  constructor(private readonly rootDir: string = defaultSessionsDir()) {}

  /** 确保目录存在 */
  async ensureDir(): Promise<void> {
    await mkdir(this.rootDir, { recursive: true });
  }

  /** 保存会话（upsert） */
  async save(snapshot: SessionSnapshot): Promise<string> {
    await this.ensureDir();
    const fileName = this.fileNameFor(snapshot);
    const filePath = join(this.rootDir, fileName);
    await writeFile(filePath, JSON.stringify(snapshot, null, 2), 'utf-8');
    return filePath;
  }

  /** 列出所有会话摘要（按 updatedAt 降序） */
  async list(): Promise<SessionEntry[]> {
    await this.ensureDir();
    const files = await readdir(this.rootDir);
    const entries: SessionEntry[] = [];
    for (const file of files) {
      if (!file.endsWith('.json')) continue;
      const filePath = join(this.rootDir, file);
      try {
        const text = await readFile(filePath, 'utf-8');
        const snapshot = JSON.parse(text) as SessionSnapshot;
        entries.push({
          id: snapshot.meta.id,
          filePath,
          fileName: file,
          meta: snapshot.meta,
          preview: buildPreview(snapshot.messages),
          messageCount: snapshot.messages.length,
        });
      } catch {
        // 跳过损坏文件
      }
    }
    entries.sort((a, b) => b.meta.updatedAt - a.meta.updatedAt);
    return entries;
  }

  /** 按 id 加载会话快照 */
  async load(id: string): Promise<SessionSnapshot | undefined> {
    const entries = await this.list();
    const entry = entries.find((e) => e.id === id);
    if (!entry) return undefined;
    const text = await readFile(entry.filePath, 'utf-8');
    return JSON.parse(text) as SessionSnapshot;
  }

  /** 删除会话 */
  async delete(id: string): Promise<boolean> {
    const entries = await this.list();
    const entry = entries.find((e) => e.id === id);
    if (!entry) return false;
    await rm(entry.filePath);
    return true;
  }

  private fileNameFor(snapshot: SessionSnapshot): string {
    const ts = new Date(snapshot.meta.updatedAt).toISOString().replace(/[:.]/g, '-');
    const shortId = snapshot.meta.id.slice(0, 8);
    return `${ts}-${shortId}.json`;
  }
}

export interface SessionEntry {
  id: string;
  filePath: string;
  fileName: string;
  meta: SessionSnapshot['meta'];
  preview: string;
  messageCount: number;
}

export function defaultSessionsDir(): string {
  return join(homedir(), '.codedog', 'sessions');
}

/** 从消息序列提取预览（第一条用户消息前 60 字符） */
function buildPreview(messages: ConversationMessage[]): string {
  const firstUser = messages.find((m) => m.role === 'user');
  if (!firstUser) return '(empty)';
  const text = firstUser.content.replace(/\s+/g, ' ').trim();
  return text.length > 60 ? text.slice(0, 60) + '…' : text;
}
