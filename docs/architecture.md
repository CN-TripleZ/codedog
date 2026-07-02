# codedog 架构文档

> 本文帮助读者快速理解 codedog 项目的整体架构、模块职责与核心数据流。
> 适合作为入门学习材料，配合源码阅读使用。

## 目录

- [1. 项目定位](#1-项目定位)
- [2. 技术栈](#2-技术栈)
- [3. 仓库结构](#3-仓库结构)
- [4. 三包分层架构](#4-三包分层架构)
- [5. 核心数据流](#5-核心数据流)
- [6. 核心模块详解](#6-核心模块详解)
  - [6.1 配置系统](#61-配置系统)
  - [6.2 权限引擎](#62-权限引擎)
  - [6.3 Skill 扫描](#63-skill-扫描)
  - [6.4 工具协议](#64-工具协议)
  - [6.5 模型客户端](#65-模型客户端)
  - [6.6 对话上下文](#66-对话上下文)
  - [6.7 会话持久化](#67-会话持久化)
  - [6.8 Agent 执行循环](#68-agent-执行循环)
  - [6.9 终端 UI](#69-终端-ui)
  - [6.10 内置工具](#610-内置工具)
- [7. Slash 命令](#7-slash-命令)
- [8. 关键设计决策](#8-关键设计决策)
- [9. 已知限制与后续规划](#9-已知限制与后续规划)
- [10. 本地开发指南](#10-本地开发指南)

---

## 1. 项目定位

**codedog** 是一个终端原生的 AI 编码助手 CLI，参考 [deepcode-cli](https://github.com/lessweb/deepcode-cli) 的功能形态，代码从零实现。

核心能力：
- 交互式终端对话（流式输出、多轮上下文）
- 6 个内置工具（文件读写、Bash、搜索等）
- Agent Skills 多级扫描系统
- 细粒度权限控制（allow / ask / deny）
- OpenAI 兼容 API（可配置切换 DeepSeek、通义、火山、Ollama 等）
- 会话持久化与 `/resume` 恢复

---

## 2. 技术栈

| 类别 | 技术 | 说明 |
|------|------|------|
| 语言 | TypeScript 5.x | 严格模式 |
| 运行时 | Node.js 22 | `.nvmrc` 锁定 |
| 包管理 | pnpm 9 + workspace | Monorepo |
| 终端 UI | React 18 + Ink 5 | 声明式终端渲染 |
| HTTP | 原生 `fetch` | Node 22 内置，无额外依赖 |
| 测试 | Vitest |（脚手架已配置，用例待补） |
| 代码规范 | ESLint 9 + Prettier 3 | |
| Git Hooks | Husky + lint-staged |（脚手架已配置） |

---

## 3. 仓库结构

```
codedog/
├── package.json              # 根包，dev 工具与脚本
├── pnpm-workspace.yaml       # 声明 packages/* 为 workspace
├── tsconfig.base.json        # 共享 TS 配置（ES2022 / NodeNext / strict / composite）
├── .nvmrc                    # node 22
├── .npmrc / .gitattributes / .prettierrc / eslint.config.mjs / .lintstagedrc
├── packages/
│   ├── core/                 # @codedog/core — 纯逻辑核心
│   │   ├── src/
│   │   │   ├── index.ts              # 统一 re-export
│   │   │   ├── types/index.ts        # 全局类型定义
│   │   │   ├── settings/index.ts     # 配置合并
│   │   │   ├── permissions/index.ts  # 权限引擎
│   │   │   ├── skills/index.ts       # Skill 解析
│   │   │   └── tools/index.ts         # 工具协议
│   │   ├── package.json
│   │   └── tsconfig.json
│   ├── sdk/                  # @codedog/sdk — 模型协议与编排
│   │   ├── src/
│   │   │   ├── index.ts              # 统一 re-export
│   │   │   ├── client/index.ts       # OpenAI 兼容流式客户端
│   │   │   ├── conversation/index.ts # 对话上下文
│   │   │   ├── session/index.ts      # 会话磁盘持久化
│   │   │   ├── loop/index.ts         # agent 执行循环
│   │   │   └── tools/index.ts        # 工具注册表
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── cli/                  # @codedog/cli — 终端 UI 与入口
│       ├── src/
│       │   ├── index.ts              # re-export App/main
│       │   ├── main.tsx              # 进程入口
│       │   ├── app/index.tsx         # App 组件（主编排器）
│       │   ├── settings/loader.ts    # 配置加载器
│       │   ├── commands/router.ts    # slash 命令路由
│       │   ├── tools/                # 6 个内置工具实现
│       │   │   ├── index.ts          # 注册表初始化
│       │   │   ├── read.ts
│       │   │   ├── write-edit.ts
│       │   │   ├── bash.ts
│       │   │   ├── grep.ts
│       │   │   └── glob.ts
│       │   └── ui/                   # Ink 组件
│       │       ├── Header.tsx        # 品牌 LOGO
│       │       ├── MessageList.tsx   # 消息列表
│       │       ├── PromptInput.tsx   # 输入框
│       │       ├── StatusLine.tsx    # 状态栏
│       │       ├── ToolConfirm.tsx   # 工具确认弹窗
│       │       └── SessionPicker.tsx  # 会话选择器
│       ├── bin/codedog.js           # shebang 入口
│       ├── package.json
│       └── tsconfig.json
└── docs/
    ├── architecture.md               # 本文
    └── superpowers/specs/
        └── 2026-07-01-codedog-cli-design.md  # 原始设计文档
```

---

## 4. 三包分层架构

### 依赖方向

```
┌─────────────────────────────────────────────────────┐
│  @codedog/cli  (终端 UI + 入口 + 内置工具实现)       │
└──────────────────────┬──────────────────────────────┘
                       │ depends on
                       ▼
┌─────────────────────────────────────────────────────┐
│  @codedog/sdk  (模型协议 + 对话 + agent 循环 + 会话) │
└──────────────────────┬──────────────────────────────┘
                       │ depends on
                       ▼
┌─────────────────────────────────────────────────────┐
│  @codedog/core  (类型 + 配置 + 权限 + Skill + 协议)  │
└─────────────────────────────────────────────────────┘
```

### 包职责边界

| 包 | 职责 | 不做什么 |
|----|------|----------|
| **core** | 纯逻辑：类型定义、配置合并、权限求值、Skill 解析、工具协议 | 不做 IO，不依赖 React，不依赖 Node API |
| **sdk** | 模型协议层与编排：HTTP 调用、流式解析、对话管理、agent 循环、工具调度、会话持久化 | 不做 UI，不依赖 React |
| **cli** | 终端 UI 与入口：Ink 组件、命令路由、内置工具的具体 IO 实现、配置加载 | 不包含可被复用的纯逻辑 |

### 为什么这样分

- **core 纯逻辑**：无 IO 依赖，便于单元测试，未来可被 VSCode 扩展等其他宿主复用
- **sdk 独立**：模型协议变更（如换 Anthropic）不影响 UI 与 core
- **cli 单入口**：UI 与工具实现（IO 密集）绑定，生命周期一致

---

## 5. 核心数据流

从用户输入到 LLM 响应的完整链路：

```
用户在 <PromptInput> 输入文本
  │
  ▼
App.handleSubmit(text)
  │
  ├─ 文本以 "/" 开头？
  │    ├─ 是 → runCommand(text, ctx) → slash 命令分支
  │    │        ├─ /new /exit /resume /sessions /model /skills /pwd /help
  │    │        └─ 返回 CommandResult，不再进入对话流
  │    │
  │    └─ 否 ↓
  │
  ▼
conversation.appendUser(text)
  + flushMessages(conversation)  // 触发 UI 重渲染显示用户消息
  │
  ▼
runAgent(conversation)
  │  + new AbortController → abortRef
  │  + setPhase('running')
  ▼
runAgentLoop({ env, conversation, tools, signal, onToolCall })
  │  （异步生成器，最多 20 轮迭代）
  ▼
streamChat(env, { model, messages, tools })
  │  POST {baseUrl}/v1/chat/completions  (stream:true, Bearer apiKey)
  │  SSE 流式解析
  ▼
for await (chunk of streamChat):
  ├─ chunk.type === 'text'      → setPhase('streaming') + setStreamingText(累积)
  ├─ chunk.type === 'tool_call' → 累积到 toolCalls[]
  └─ chunk.type === 'done'      → break
  │
  ▼
conversation.appendAssistant(textBuffer, toolCalls?)
  │
  ├─ toolCalls.length === 0？
  │    ├─ 是 → yield { type: 'done' } → 结束
  │    │
  │    └─ 否 → 对每个 toolCall:
  │         ├─ tools.get(name) 未找到 → 回填 error
  │         ├─ onToolCall(toolCall) → handleToolConfirm:
  │         │    setPhase('confirming') + 弹 <ToolConfirm>
  │         │    用户 allow → resolve(true)
  │         │    用户 deny  → resolve(false) → 回填 "Permission denied"
  │         ├─ tool.execute(arguments, ctx)
  │         └─ conversation.appendToolResult(callId, resultStr)
  │
  ▼ （回到循环顶部，LLM 看到 tool 结果继续生成）
finally:
  setStreamingText('')
  setPhase('idle')
  flushMessages(conv)
  persistSession(conv) → SessionStore.save(~/.codedog/sessions/<时间>-<短ID>.json)
  │
  ▼
等待下一轮 <PromptInput>
```

### 关键设计点

- **Agent 循环是异步生成器**：UI 通过 `for await` 消费事件，天然支持流式中断
- **`AbortSignal` 贯穿**：从 App 传到 `streamChat` 的 fetch 和 `ToolContext`，Esc 键触发 `abortRef.current.abort()`
- **工具结果以 JSON 字符串回填**：作为 `role: 'tool'` 消息，让 LLM 自行决定下一步
- **持久化在 `finally` 中**：失败被静默吞掉，不阻塞对话

---

## 6. 核心模块详解

### 6.1 配置系统

**文件**：`packages/core/src/settings/index.ts` + `packages/cli/src/settings/loader.ts`

#### 多级合并（优先级从低到高）

1. `DEFAULT_SETTINGS`（model=`deepseek-chat`，baseUrl=`https://api.deepseek.com`）
2. `~/.codedog/settings.json`（用户级）
3. `<project>/.codedog/settings.json`（项目级）
4. 环境变量：`CODEDOG_API_KEY` / `CODEDOG_MODEL` / `CODEDOG_BASE_URL`

#### 配置结构

```typescript
// 用户级 settings.json
interface UserSettings {
  env?: { model?: string; baseUrl?: string; apiKey?: string };
  permissions?: { rules?: PermissionRule[]; defaultAction?: PermissionAction };
  skills?: { extraPaths?: string[] };
}

// 合并后
interface ResolvedSettings {
  env: EnvConfig;
  permissions: PermissionPolicy;
  skills: { extraPaths: string[] };
}
```

#### 合并规则

`deepMerge(base, override)`：
- 对象 → 递归合并
- 数组 → 后者整体替换（不拼接）
- 基本类型 → 后者覆盖
- `undefined` / `null` → 不覆盖

#### 配置文件示例

```json
{
  "env": {
    "model": "deepseek-chat",
    "baseUrl": "https://api.deepseek.com",
    "apiKey": "sk-xxx"
  },
  "permissions": {
    "rules": [
      { "tool": "Read:*", "action": "allow" },
      { "tool": "Bash:*", "action": "ask" }
    ],
    "defaultAction": "ask"
  }
}
```

---

### 6.2 权限引擎

**文件**：`packages/core/src/permissions/index.ts`

#### 策略模型

```typescript
type PermissionAction = 'allow' | 'ask' | 'deny';

interface PermissionRule {
  tool: string;          // glob 匹配，如 "Bash:*"、"Read:*"
  action: PermissionAction;
}

interface PermissionPolicy {
  rules: PermissionRule[];
  defaultAction: PermissionAction;
}
```

#### 求值逻辑

```typescript
function resolvePermission(policy, toolName): PermissionAction
```

按 `rules` 数组顺序匹配第一个命中的规则，否则返回 `defaultAction`。

#### 默认策略

| 工具 | 默认权限 | 含义 |
|------|----------|------|
| Read / Grep / Glob | `allow` | 只读工具自动执行 |
| Write / Edit / Bash | `ask` | 写操作弹确认框 |
| 其他 | `ask` | 未知工具默认询问 |

#### UI 交互

当 action 为 `ask` 时，`App` 通过 `handleToolConfirm` 回调弹出 `<ToolConfirm>` 组件，用户选 y/n。

> **注意**：当前 MVP 实现中，所有工具统一通过 `onToolCall` 回调走 UI 确认。`resolvePermission` 与 `DEFAULT_PERMISSION_POLICY` 已定义但尚未接入主流程，后续会按规则自动放行 `allow` 的工具。

---

### 6.3 Skill 扫描

**文件**：`packages/core/src/skills/index.ts`

#### 扫描路径（优先级从高到低）

| 作用域 | 路径 | 说明 |
|--------|------|------|
| 项目级 | `./.codedog/skills/` | codedog 原生 |
| 项目级 | `./.agents/skills/` | 跨客户端互通 |
| 用户级 | `~/.codedog/skills/` | codedog 原生 |
| 用户级 | `~/.agents/skills/` | 跨客户端互通 |

#### Skill 文件格式

Markdown + YAML frontmatter：

```markdown
---
name: my-skill
description: 描述何时使用
trigger: keyword_or_regex
---

Skill 内容（指令文本）
```

#### 解析函数

```typescript
function parseSkill(content: string, filePath: string, source: SkillSource): Skill | null
function deduplicateSkills(skills: Skill[]): Skill[]
```

`parseSkill` 是纯字符串处理，不读文件系统。文件遍历由调用方（cli 层）完成。

> **注意**：当前 `/skills` 命令仅打印占位文案，文件遍历 IO 部分待实现。

---

### 6.4 工具协议

**文件**：`packages/core/src/tools/index.ts`

#### 接口定义

```typescript
interface ToolDefinition<TParams, TResult> {
  name: string;                    // 全局唯一，如 "Read"、"Bash"
  description: string;             // 给 LLM 的描述
  inputSchema: JsonSchema;         // 参数 JSON Schema
  execute(params: TParams, ctx: ToolContext): Promise<ToolResult<TResult>>;
}

interface ToolContext {
  workingDirectory: string;
  permission: PermissionAction;
  abortSignal: AbortSignal;
}

type ToolResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };
```

#### OpenAI 格式转换

```typescript
function toFunctionSpec(tool: ToolDefinition) {
  return {
    type: 'function',
    function: { name, description, parameters: inputSchema },
  };
}
```

#### 工具注册表（sdk 层）

**文件**：`packages/sdk/src/tools/index.ts`

```typescript
class ToolRegistry {
  register(tool): void          // 重名抛错
  get(name): ToolDefinition | undefined
  list(): ToolDefinition[]
  toFunctionSpecs(): FunctionSpec[]   // 批量转 OpenAI 格式
}
```

---

### 6.5 模型客户端

**文件**：`packages/sdk/src/client/index.ts`

#### 调用端点

`POST {baseUrl}/v1/chat/completions`，OpenAI 兼容协议。

#### 流式实现

```typescript
async function* streamChat(env: EnvConfig, params: ChatParams): AsyncIterable<ChatChunk>
```

**SSE 解析逻辑**：
1. 按 `\n` 分割 buffer
2. 每行以 `data:` 开头的提取数据部分
3. `[DONE]` 标志结束
4. JSON 解析 delta：
   - `delta.content` → yield `{ type: 'text', delta }`
   - `delta.tool_calls` → 按 index 累积 name 与 arguments，结束时 flush

#### Chunk 类型

```typescript
type ChatChunk =
  | { type: 'text'; delta: string }
  | { type: 'tool_call'; toolCall: ToolCall }
  | { type: 'done'; finishReason: string };
```

#### 容错

- `safeParseArgs`：JSON 解析失败时回退为 `{ _raw: args }`
- 非 2xx 响应抛错（由调用方 catch）

---

### 6.6 对话上下文

**文件**：`packages/sdk/src/conversation/index.ts`

#### Conversation 类

```typescript
class Conversation {
  messages: ConversationMessage[];   // 消息序列
  meta: SessionMeta;                 // 会话元信息

  appendSystem(text): void
  appendUser(text): void
  appendAssistant(content, toolCalls?): void
  appendToolResult(callId, result): void

  toJSON(): SessionSnapshot          // 序列化
  static fromJSON(snapshot): Conversation   // 反序列化

  toApiMessages(): object[]          // 转 OpenAI 格式
  estimateTokens(): number           // 字符数 / 4 粗估
}
```

#### SessionMeta

```typescript
interface SessionMeta {
  id: string;          // randomUUID
  createdAt: number;
  updatedAt: number;
  model: string;
  cwd: string;
}
```

#### OpenAI 格式转换

`toApiMessages()` 将内部消息转为 OpenAI API 格式：
- `toolCalls` → `tool_calls` 数组
- `toolCallId` → `tool_call_id` 字段

---

### 6.7 会话持久化

**文件**：`packages/sdk/src/session/index.ts`

#### SessionStore 类

```typescript
class SessionStore {
  constructor(rootDir?: string)   // 默认 ~/.codedog/sessions

  async save(snapshot: SessionSnapshot): Promise<string>   // 返回文件路径
  async list(): Promise<SessionEntry[]>                     // 按 updatedAt 降序
  async load(id: string): Promise<SessionSnapshot | undefined>
  async delete(id: string): Promise<boolean>
}
```

#### 文件格式

- **路径**：`~/.codedog/sessions/<ISO时间戳>-<短ID>.json`
- **内容**：`SessionSnapshot`（meta + messages）

#### SessionEntry（列表项）

```typescript
interface SessionEntry {
  id: string;
  filePath: string;
  fileName: string;
  meta: SessionMeta;
  preview: string;       // 第一条用户消息前 60 字符
  messageCount: number;
}
```

#### 调用点

- **保存**：`App.runAgent` 的 `finally` 块，每轮对话结束自动保存
- **恢复**：`/resume` → `handleResume` → `<SessionPicker>` → `handleSelectSession`
- **列出**：`/sessions` → `handleListSessions` 直接打印

---

### 6.8 Agent 执行循环

**文件**：`packages/sdk/src/loop/index.ts`

#### 函数签名

```typescript
async function* runAgentLoop(opts: AgentLoopOptions): AsyncIterable<AgentEvent>
```

#### 循环逻辑

```
for (i = 0; i < 20; i++) {
  1. streamChat(conversation) — 流式获取响应
  2. 累积 text delta + tool_calls
  3. conversation.appendAssistant(text, toolCalls)
  4. if (toolCalls.length === 0) → yield done, return
  5. for each toolCall:
     - 权限确认 (onToolCall 回调)
     - 执行 tool.execute()
     - conversation.appendToolResult(callId, result)
  6. 继续下一轮（LLM 看到 tool 结果继续生成）
}
```

#### AgentEvent 类型

```typescript
type AgentEvent =
  | { type: 'text'; delta: string }
  | { type: 'tool_call_start'; toolCall: ToolCall }
  | { type: 'tool_call_result'; toolCall: ToolCall; result: string; isError: boolean }
  | { type: 'done' };
```

#### 关键设计

- **异步生成器**：UI 通过 `for await` 消费，天然支持流式
- **MAX_ITERATIONS = 20**：防止死循环
- **onToolCall 回调**：UI 层返回 `Promise<boolean>` 桥接同步的工具执行与异步的用户确认

---

### 6.9 终端 UI

**文件**：`packages/cli/src/app/index.tsx` + `packages/cli/src/ui/`

#### App 状态机

```typescript
type Phase = 'idle' | 'running' | 'confirming' | 'streaming' | 'resuming';
```

| 状态 | 含义 | 触发转移 |
|------|------|----------|
| idle | 等待用户输入 | submit → running |
| running | agent 循环中，无流式文本 | text chunk → streaming；done → idle |
| streaming | 流式接收 LLM 文本 | tool_call → running；done → idle |
| confirming | 等待用户确认工具执行 | allow/deny → running |
| resuming | 显示 SessionPicker | select/cancel → idle |

#### 组件树

```
<App>
  <Header />                  # 品牌 LOGO
  {phase === 'resuming' ? (
    <SessionPicker />         # 会话选择器
  ) : (
    <>
      <MessageList>           # 历史消息渲染
        <UserMessage />
        <AssistantMessage />
        <ToolCallMessage />
        <ToolResultMessage />
      </MessageList>
      {pendingConfirm ? <ToolConfirm /> : null}
      <StatusLine />          # 模型 + cwd + 状态
      <PromptInput />         # 多行输入
    </>
  )}
</App>
```

#### PromptInput 输入处理

**文件**：`packages/cli/src/ui/PromptInput.tsx`

手写 stdin 监听（未用 ink-text-input 依赖），逐字符处理：

| 输入 | 动作 |
|------|------|
| `\r` / `\n` | 提交（Enter） |
| `\x0a` | 换行（Ctrl+J，模拟 Shift+Enter） |
| `\x7f` / `\x08` | 退格 |
| `\x03` | Ctrl+C → 退出 |
| `\x04` | Ctrl+D → 退出 |
| `\x1b` | Esc → 中止（仅 busy 时） |
| 其他可打印字符 | 追加到输入值 |

> **关键实现细节**：用 `valueRef` 同步跟踪当前输入值，避免 React `setState` 异步导致的多字符批处理时读到旧值。

#### 退出流程

`handleExit()` 执行：
1. `abortRef.current?.abort()` — 中止 agent 循环
2. `exit()` — Ink 的 `useApp().exit`（异步卸载 React）
3. `unmount()` — 手动卸载 Ink
4. `process.stdin.setRawMode(false)` — 恢复终端
5. `process.stdin.pause()` — 释放 stdin
6. `process.exit(0)` — 终止进程

> **为什么需要手动 `process.exit`**：Ink 的 `exit()` 只触发 React 卸载，不终止进程。stdin 的 raw mode 与 data 监听会让 Node 认为还有活跃引用，进程不会自动退出。

---

### 6.10 内置工具

**文件**：`packages/cli/src/tools/`

注册入口：`createToolRegistry()` 在 `packages/cli/src/tools/index.ts`

| 工具 | 文件 | 职责 | 关键约束 | 权限 |
|------|------|------|----------|------|
| `Read` | `read.ts` | 读取文件（行号格式） | 默认 2000 行上限，支持 offset/limit 分页 | allow |
| `Write` | `write-edit.ts` | 写入文件 | 自动创建父目录 | ask |
| `Edit` | `write-edit.ts` | 精确字符串替换 | `old_string` 必须唯一匹配 | ask |
| `Bash` | `bash.ts` | 执行 shell 命令 | 120s 超时（上限 600s），输出截断 100KB | ask |
| `Grep` | `grep.ts` | 内容正则搜索 | 优先 ripgrep，降级内置遍历；支持 content/files_with_matches/count 模式 | allow |
| `Glob` | `glob.ts` | 文件名模式匹配 | glob → 正则转换，结果上限 1000 条 | allow |

---

## 7. Slash 命令

**文件**：`packages/cli/src/commands/router.ts`

| 命令 | 别名 | 动作 | 返回值 |
|------|------|------|--------|
| `/new` | — | 开新对话 | `handled` |
| `/resume` | `/history` | 进入会话选择器 | `resume` |
| `/sessions` | — | 打印所有历史会话摘要 | `handled` |
| `/model [name]` | — | 查看 / 切换模型 | `handled` |
| `/skills` | — | 列出 skills（占位） | `handled` |
| `/pwd` | — | 打印工作目录 | `handled` |
| `/help` | — | 打印命令帮助 | `handled` |
| `/exit` | `/quit` | 退出 | `exit` |

非 `/` 开头的输入返回 `{ kind: 'continue' }`，进入正常对话流。

---

## 8. 关键设计决策

### 8.1 为什么用异步生成器做 Agent 循环

`runAgentLoop` 是 `AsyncIterable<AgentEvent>`，UI 通过 `for await` 消费。

**优点**：
- 天然支持流式（text delta 逐个 yield）
- 背压控制（UI 消费慢时 loop 自然暂停）
- 中断简单（`AbortSignal` 传入，abort 后生成器自动结束）

### 8.2 为什么用 ref 跟踪 PromptInput 的 value

React 的 `setState` 是异步的。当终端一次发送多个字符（如粘贴或 expect 的 `send "hi\r"`）时，for 循环逐字符处理，但闭包里的 `value` 变量不会立即更新。

**解决方案**：用 `useRef` 同步跟踪当前值：

```typescript
const valueRef = useRef('');

const updateValue = (next: string) => {
  valueRef.current = next;   // 同步更新 ref
  setValue(next);            // 异步更新 state（触发重渲染）
};
```

### 8.3 为什么工具确认用 Promise 桥接

`runAgentLoop` 中的 `onToolCall` 回调返回 `Promise<boolean>`，但 UI 确认是事件驱动的（用户按 y/n）。

**桥接方案**：

```typescript
const handleToolConfirm = (toolCall) => {
  return new Promise<boolean>((resolve) => {
    setPendingConfirm({ toolCall, resolve });  // 弹 UI
  });
};

// 用户按 y
const handleAllow = () => {
  pendingConfirm.resolve(true);   // resolve Promise，loop 继续
  setPendingConfirm(null);
};
```

### 8.4 Monorepo 的 tsconfig references 模式

子包之间通过 TypeScript `references` 引用，而非 `paths` 指向源码。

**为什么**：用 `paths` 指向其他包源码时，TS 会因 `rootDir` 限制报错（TS6059）。

**正确做法**：
- 子包 tsconfig 只声明 `references: [{ path: "../core" }]`
- 运行时通过 pnpm workspace 符号链接 + `package.json` 的 `exports` 解析到 `dist/`
- `tsc -b` 按依赖顺序构建：core → sdk → cli

---

## 9. 已知限制与后续规划

### 当前限制

1. **权限策略未完全接入**：`resolvePermission` 已定义但所有工具统一走 `onToolCall` 确认
2. **Skill 扫描 IO 未实现**：`parseSkill` 是纯字符串处理，文件遍历部分待补
3. **测试用例待补**：Vitest 已配置，覆盖率不足
4. **core/src 下有编译产物**：构建配置待清理，产物应只输出到 `dist/`

### 后续规划

- MCP 协议集成
- VSCode 扩展
- 思考模式 / 推理强度控制
- 可插拔 StatusLine（module / command provider）
- 通知系统（Slack webhook 等）
- Web 搜索工具
- 多模态图片输入
- `/undo` 命令（回滚代码与对话）

---

## 10. 本地开发指南

### 环境准备

```bash
# 要求 Node.js 22+ 与 pnpm 9+
nvm use 22

# 安装依赖
pnpm install

# 构建所有包（按依赖顺序：core → sdk → cli）
pnpm -r build

# 全局 link，让 codedog 命令可用
pnpm --filter @codedog/cli link --global
```

### 配置 API Key

在 `~/.codedog/settings.json` 写入：

```json
{
  "env": {
    "model": "deepseek-chat",
    "baseUrl": "https://api.deepseek.com",
    "apiKey": "sk-xxx"
  }
}
```

或用环境变量：

```bash
export CODEDOG_API_KEY=sk-xxx
codedog
```

### 常用命令

```bash
pnpm build           # 构建所有包
pnpm dev             # 监听模式
pnpm check           # typecheck + lint + format check
pnpm test            # 运行测试
pnpm --filter @codedog/core build   # 只构建 core
```

### 运行

```bash
codedog              # 全局安装后直接运行
# 或
node packages/cli/bin/codedog.js
```

### 启动后界面

```
   / \__
  (    @\___     码狗 Code Dog
  /         O
 /   (_____ /
/_____/   U
AI 智能助手 · model: deepseek-chat

[deepseek-chat] ~/your/cwd

> █

[Enter submit] [Shift+Enter newline] [/help commands] [/resume history]
```

### 快捷键

| 键 | 动作 |
|----|------|
| Enter | 提交 |
| Shift+Enter / Ctrl+J | 换行 |
| Esc | 中止当前响应 |
| Ctrl+C / Ctrl+D | 退出 |

### 调试技巧

- **查看 stdin 数据**：在 `PromptInput` 的 `onData` 加 `process.stderr.write`
- **查看 agent 事件**：在 `runAgent` 的 `for await` 加日志
- **跳过工具确认**：临时把 `onToolCall` 改为 `() => Promise.resolve(true)`
- **单独测试 SessionStore**：用 `new SessionStore('/tmp/test-sessions')` 指向临时目录

---

## 附：源码导航

| 想了解 | 看这里 |
|--------|--------|
| 整体架构 | `docs/architecture.md`（本文） |
| 原始设计 | `docs/superpowers/specs/2026-07-01-codedog-cli-design.md` |
| 类型定义 | `packages/core/src/types/index.ts` |
| 配置合并 | `packages/core/src/settings/index.ts` |
| 权限引擎 | `packages/core/src/permissions/index.ts` |
| Skill 解析 | `packages/core/src/skills/index.ts` |
| 工具协议 | `packages/core/src/tools/index.ts` |
| HTTP 客户端 | `packages/sdk/src/client/index.ts` |
| 对话管理 | `packages/sdk/src/conversation/index.ts` |
| 会话持久化 | `packages/sdk/src/session/index.ts` |
| Agent 循环 | `packages/sdk/src/loop/index.ts` |
| 工具注册表 | `packages/sdk/src/tools/index.ts` |
| App 主编排 | `packages/cli/src/app/index.tsx` |
| 命令路由 | `packages/cli/src/commands/router.ts` |
| 配置加载 | `packages/cli/src/settings/loader.ts` |
| 输入处理 | `packages/cli/src/ui/PromptInput.tsx` |
| 消息渲染 | `packages/cli/src/ui/MessageList.tsx` |
| 工具确认 | `packages/cli/src/ui/ToolConfirm.tsx` |
| 会话选择 | `packages/cli/src/ui/SessionPicker.tsx` |
| 内置工具实现 | `packages/cli/src/tools/*.ts` |
