import { spawn } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';

export type CommandResult =
  | { kind: 'continue' } // 继续正常对话流程（非 slash 输入）
  | { kind: 'handled' } // 命令已处理，等待下一轮输入
  | { kind: 'exit' };

export interface CommandContext {
  cwd: string;
  model: string;
  setModel: (m: string) => void;
  newConversation: () => void;
  listSkills: () => void;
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
    case 'model':
      if (arg) {
        ctx.setModel(arg);
        console.log(`model set to: ${arg}`);
      } else {
        console.log(`current model: ${ctx.model}`);
      }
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

function printHelp(): void {
  console.log(`codedog commands:
  /new              start new conversation
  /model [name]     show or set model
  /skills           list available skills
  /pwd              print working directory
  /help             show this help
  /exit             quit`);
}
