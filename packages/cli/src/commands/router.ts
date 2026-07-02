import { BUILTIN_MODEL_PROFILES, type ModelProfile } from '@codedog/core';

export type CommandResult =
  | { kind: 'continue' } // 继续正常对话流程（非 slash 输入）
  | { kind: 'handled' } // 命令已处理，等待下一轮输入
  | { kind: 'resume' } // 进入会话选择器
  | { kind: 'exit' };

export interface CommandContext {
  cwd: string;
  model: string;
  setModel: (m: string) => void;
  /** 切换到预置 profile：更新 model+baseUrl、持久化、返回是否缺 apiKey */
  switchModelProfile: (profile: ModelProfile) => { apiKeyMissing: boolean };
  /** 设置 apiKey 并持久化到用户级 settings.json */
  setApiKey: (value: string) => void;
  /** 读取当前 apiKey（供 /config get 判断空/非空，不回显明文） */
  apiKey: string;
  newConversation: () => void;
  listSkills: () => void;
  listSessions: () => Promise<void>;
}

/**
 * 路由 slash 命令。
 * @returns CommandResult
 */
export function runCommand(input: string, ctx: CommandContext): CommandResult {
  const trimmed = input.trim();
  if (!trimmed.startsWith('/')) return { kind: 'continue' };

  const [cmd, ...rest] = trimmed.slice(1).split(/\s+/);
  const arg = rest.join(' ');

  switch (cmd) {
    case 'new':
      ctx.newConversation();
      return { kind: 'handled' };
    case 'exit':
    case 'quit':
      return { kind: 'exit' };
    case 'resume':
    case 'history':
      return { kind: 'resume' };
    case 'sessions':
      void ctx.listSessions();
      return { kind: 'handled' };
    case 'model':
      handleModelCommand(arg, ctx);
      return { kind: 'handled' };
    case 'config':
      handleConfigCommand(rest, ctx);
      return { kind: 'handled' };
    case 'skills':
      ctx.listSkills();
      return { kind: 'handled' };
    case 'help':
      printHelp();
      return { kind: 'handled' };
    case 'pwd':
      console.log(ctx.cwd);
      return { kind: 'handled' };
    default:
      console.log(`unknown command: /${cmd} — try /help`);
      return { kind: 'handled' };
  }
}

/** /model [name|index] — 列表 / 切换 / unknown */
function handleModelCommand(arg: string, ctx: CommandContext): void {
  if (!arg || arg === 'help') {
    printModelList(ctx.model);
    return;
  }
  const profile = resolveModelArg(arg);
  if (!profile) {
    console.log(`unknown model: ${arg}. Try /model to list.`);
    return;
  }
  const { apiKeyMissing } = ctx.switchModelProfile(profile);
  console.log(`model set to: ${profile.model} (${profile.name})`);
  if (apiKeyMissing) {
    console.log(`API key not set for ${profile.name}.`);
    console.log(`Get one at ${getKeyUrl(profile)}, then run:`);
    console.log(`  /config set apiKey <your-key>`);
    console.log(`Or set env: CODEDOG_API_KEY=<your-key>`);
  } else if (ctx.apiKey) {
    console.log(`apiKey: configured`);
  }
}

/** 按 name 或序号解析；未匹配返回 undefined */
function resolveModelArg(arg: string): ModelProfile | undefined {
  const n = Number(arg);
  if (Number.isInteger(n) && String(n) === arg) {
    if (n >= 1 && n <= BUILTIN_MODEL_PROFILES.length) {
      return BUILTIN_MODEL_PROFILES[n - 1];
    }
    return undefined;
  }
  return BUILTIN_MODEL_PROFILES.find((p) => p.name === arg);
}

/** 打印当前模型 + 预置清单 */
function printModelList(currentModel: string): void {
  const currentProfile = BUILTIN_MODEL_PROFILES.find((p) => p.model === currentModel);
  const profileLabel = currentProfile ? currentProfile.name : 'unknown profile';
  console.log(`current model: ${currentModel} (${profileLabel})`);
  console.log('');
  console.log('Available models:');
  const nameWidth = Math.max(...BUILTIN_MODEL_PROFILES.map((p) => p.name.length));
  const modelWidth = Math.max(...BUILTIN_MODEL_PROFILES.map((p) => p.model.length));
  for (let i = 0; i < BUILTIN_MODEL_PROFILES.length; i++) {
    const p = BUILTIN_MODEL_PROFILES[i];
    const idx = `[${i + 1}]`;
    const isCurrent = p.model === currentModel;
    const mark = isCurrent ? ' (current)' : '';
    console.log(
      `  ${idx} ${p.name.padEnd(nameWidth)}  ${p.model.padEnd(modelWidth)}  ${p.description}${mark}`,
    );
  }
  console.log('');
  console.log('Switch with: /model <name|index>');
}

function getKeyUrl(profile: ModelProfile): string {
  return profile.name === 'siliconflow'
    ? 'https://cloud.siliconflow.cn/'
    : 'https://platform.deepseek.com/';
}

/** /config <subcommand> <key> [value] */
function handleConfigCommand(tokens: string[], ctx: CommandContext): void {
  const sub = tokens[0];
  if (!sub) {
    console.log('config commands:');
    console.log('  /config set apiKey <value>   set apiKey');
    console.log('  /config get apiKey            show apiKey status');
    return;
  }
  if (sub === 'set') {
    const key = tokens[1];
    const value = tokens.slice(2).join(' ');
    if (key !== 'apiKey') {
      console.log('only apiKey is supported in this version');
      return;
    }
    if (!value) {
      console.log('usage: /config set apiKey <value>');
      return;
    }
    ctx.setApiKey(value);
    console.log('apiKey set and saved to ~/.codedog/settings.json');
    return;
  }
  if (sub === 'get') {
    const key = tokens[1];
    if (key !== 'apiKey') {
      console.log('only apiKey is supported in this version');
      return;
    }
    console.log(ctx.apiKey ? 'apiKey: configured' : 'apiKey: not set');
    return;
  }
  console.log(`unknown config command: ${sub}`);
}

function printHelp(): void {
  console.log(`codedog commands:
  /new              start new conversation
  /resume           select a saved session to resume
  /sessions         list all saved sessions
  /model [name|index]  show or switch model
  /config set <key> <value>  set config (apiKey)
  /skills           list available skills
  /pwd              print working directory
  /help             show this help
  /exit             quit`);
}
