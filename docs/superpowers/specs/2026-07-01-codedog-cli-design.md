# codedog CLI 设计文档

> 状态：Draft · 创建日期：2026-07-01
> 参考项目：https://github.com/lessweb/deepcode-cli

## 1. 目标与定位

**codedog** 是一个终端原生的 AI 编码助手 CLI，定位为 deepcode-cli 的功能镜像，但代码从零实现，不复制任何源码。

### 核心目标

- 终端原生交互式 AI 对话（流式输出、多轮上下文、历史会话）
- 内置工具集：文件读写、Bash 执行、Grep/Glob 搜索、代码编辑
- Agent Skills 系统：多级扫描（项目级、用户级、`.agents/skills/` 跨客户端互通）
- 细粒度权限控制：每个工具 allow/ask/deny 策略
- OpenAI 兼容 API：可配置切换 DeepSeek、通义、火山、本地 Ollama 等
- 配置体系：用户级 `~/.codedog/settings.json` + 项目级 `.codedog/settings.json`

### 非目标（MVP 不做）

- MCP 协议集成（后续迭代）
- 多协议多厂商支持（仅 OpenAI 兼容协议）
- VSCode 扩展（后续迭代）
- 思考模式/推理强度控制（后续迭代）

### 发布形态

先本地 `pnpm link` 开发验证，成熟后发布到 npm 公共仓库。`@codedog/cli` 为 bin 入口（`codedog` 命令），sdk 与 core 作为内部依赖。

## 2. 技术栈

| 类别 | 技术 |
|------|------|
| 语言 | TypeScript 5.x |
| 运行时 | Node.js 22（`.nvmrc` 锁定） |
| 包管理 | pnpm + workspace |
| 终端 UI | React 18 + Ink 4 |
| HTTP | 原生 fetch（Node 22 内置） |
| 测试 | Vitest |
| 代码规范 | ESLint + Prettier |
| Git Hooks | Husky + lint-staged |
| 行尾 | LF（`.gitattributes`） |

## 3. 总体架构

三包分层 Monorepo，依赖方向 `cli → sdk → core`，core 不依赖任何其他包。

```
codedog/
├── package.json              # 根包，dev 工具与脚本
├── pnpm-workspace.yaml       # packages/*
├── tsconfig.base.json        # 共享 TS 配置
├── .nvmrc                    # node 22
├── .gitattributes            # LF
├── .npmrc
├── packages/
│   ├── core/                 # @codedog/core — 纯逻辑，无 IO
│   │   ├── src/
│   │   │   ├── settings/     # ResolvedSettings、多级合并、normalize
│   │   │   ├── types/        # Tool、Permission、Skill、Session 等类型
│   │   │   ├── permissions/  # allow/ask/deny 引擎、策略求值
│   │   │   ├── skills/       # 多级扫描器（项目/用户/.agents）
│   │   │   └── tools/        # 工具协议定义（schema、执行接口）
│   │   ├── package.json
│   │   └── tsconfig.json
│   ├── sdk/                  # @codedog/sdk — 模型协议与编排
│   │   ├── src/
│   │   │   ├── client/       # OpenAI 兼容 HTTP 客户端、流式解析
│   │   │   ├── conversation/ # 消息序列、上下文管理、token 估算
│   │   │   ├── loop/         # agent 执行循环（tool_call → 执行 → 回填）
│   │   │   └── tools/        # 工具注册表、调度器
│   │   ├── package.json
│   │   └── tsconfig.json
│   └── cli/                  # @codedog/cli — Ink 终端 UI
│       ├── src/
│       │   ├── app/          # App.tsx 主编排、状态机
│       │   ├── ui/           # PromptInput、StatusLine、消息渲染
│       │   ├── commands/     # /new /resume /model /skills /exit 等
│       │   ├── tools/        # 内置工具实现（Read/Write/Edit/Bash/Grep/Glob）
│       │   └── main.tsx      # 入口
│       ├── bin/codedog.js     # shebang 入口
│       ├── package.json
│       └── tsconfig.json
└── docs/                     # 用户文档
    ├── configuration.md
    ├── permission.md
    └── skills.md
```

### 包职责边界

- **@codedog/core**：纯逻辑，无 IO 依赖，无 React 依赖。包含类型定义、配置合并、权限引擎、Skill 扫描器接口、工具协议定义。可被任何环境复用（CLI、未来 VSCode 扩展）。
- **@codedog/sdk**：模型协议层与编排。依赖 core 的类型与协议。负责 OpenAI 兼容 HTTP 调用、流式解析、对话上下文管理、agent 执行循环、工具调度。无 UI 依赖。
- **@codedog/cli**：终端 UI 与入口。依赖 sdk 与 core。内置工具的具体实现（Bash、文件操作等 IO 操作）放在此包，因为它们是 IO 密集的，与 UI 生命周期相关。

## 4. 核心模块设计

### 4.1 配置系统（@codedog/core/settings）

**多级配置合并**（优先级从低到高）：

1. 内置默认值
2. `~/.codedog/settings.json`（用户级）
3. `<project>/.codedog/settings.json`（项目级）
4. 环境变量（`CODEDOG_*` 前缀覆盖）

**ResolvedSettings 结构**：

```typescript
interface ResolvedSettings {
  env: {
    model: string;          // 默认 "deepseek-chat"
    baseUrl: string;        // 默认 "https://api.deepseek.com"
    apiKey: string;        // 从 env 或 settings 读取
  };
  permissions: PermissionPolicy;       // 工具权限策略
  skills: SkillsSettings;              // skill 扫描配置
  statusline?: StatusLineConfig[];     // 状态栏插件（后续迭代）
  notify?: string;                     // 通知脚本路径（后续迭代）
}
```

**合并规则**：对象深度合并，数组替换不合并，`undefined` 不覆盖。

### 4.2 权限引擎（@codedog/core/permissions）

**策略模型**：

```typescript
type PermissionAction = "allow" | "ask" | "deny";

interface PermissionPolicy {
  // 通配符匹配工具名，如 "Bash:*"、"Read:*"
  rules: Array<{
    tool: string;          // glob 匹配
    action: PermissionAction;
  }>;
  defaultAction: PermissionAction;  // 默认 "ask"
}

// 求值：按规则顺序匹配第一个命中的 action，否则 defaultAction
function resolvePermission(
  policy: PermissionPolicy,
  toolName: string
): PermissionAction;
```

**UI 交互**：当 action 为 "ask" 时，UI 层弹出确认（y/n/always），用户选 "always" 时动态写入项目级 settings。

### 4.3 Skill 扫描器（@codedog/core/skills）

**扫描路径**（优先级从高到低）：

| 作用域 | 路径 | 说明 |
|--------|------|------|
| 项目级 | `./.codedog/skills/` | codedog 原生 |
| 项目级 | `./.agents/skills/` | 跨客户端互通 |
| 用户级 | `~/.codedog/skills/` | codedog 原生 |
| 用户级 | `~/.agents/skills/` | 跨客户端互通 |

**Skill 文件格式**：Markdown + YAML frontmatter

```markdown
---
name: my-skill
description: 描述何时使用
trigger: keyword_or_regex
---

Skill 内容（指令文本）
```

**Skill 对象**：

```typescript
interface Skill {
  name: string;
  description: string;
  trigger?: string;
  content: string;
  source: "project" | "user" | "agents-project" | "agents-user";
  filePath: string;
}
```

扫描器返回去重后的 `Skill[]`，同名 skill 按优先级保留高者。

### 4.4 工具协议（@codedog/core/tools）

**工具接口**：

```typescript
interface ToolDefinition<TParams = unknown, TResult = unknown> {
  name: string;                    // 全局唯一，如 "Read"、"Bash"
  description: string;            // 给 LLM 的描述
  inputSchema: JSONSchema;        // 参数 JSON Schema
  execute(params: TParams, ctx: ToolContext): Promise<ToolResult<TResult>>;
}

interface ToolContext {
  workingDirectory: string;
  permission: PermissionAction;    // 已求值的权限
  abortSignal: AbortSignal;
}

type ToolResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };
```

工具注册表（`@codedog/sdk/tools`）维护 `Map<string, ToolDefinition>`，SDK 在 agent 循环中按 LLM 返回的 `tool_calls` 调度。

### 4.5 模型客户端（@codedog/sdk/client）

**OpenAI 兼容 `/v1/chat/completions` 端点**，支持：

- `stream: true` 流式响应（SSE 解析）
- `tools` 参数（function calling）
- 系统消息（注入工具 schema、Skill 内容、系统提示）
- 错误重试（429/5xx，指数退避）

**流式解析**：

```typescript
async function* streamChat(params: ChatParams): AsyncIterable<ChatChunk>;
// ChatChunk: { type: "text", delta } | { type: "tool_call", toolCall } | { type: "done" }
```

**配置来源**：`ResolvedSettings.env`。

### 4.6 对话上下文（@codedog/sdk/conversation）

```typescript
interface ConversationMessage {
  role: "system" | "user" | "assistant" | "tool";
  content: string;
  toolCalls?: ToolCall[];      // assistant 消息携带的工具调用
  toolCallId?: string;         // tool 消息回填的调用 ID
}

interface Conversation {
  messages: ConversationMessage[];
  // 系统消息组装：系统提示 + 工具 schema + 命中的 skills
  appendSystem(text: string): void;
  appendUser(text: string): void;
  appendAssistant(msg: AssistantMessage): void;
  appendToolResult(callId: string, result: string): void;
  // token 估算（字符数 / 4 粗估），超过阈值时截断历史
  estimateTokens(): number;
}
```

**会话持久化**：每次对话保存到 `~/.codedog/sessions/<timestamp>.json`，`/resume` 命令可加载历史。

### 4.7 Agent 执行循环（@codedog/sdk/loop）

```
┌────────────────────────────────────────────────────────────┐
│  1. 组装 Conversation（系统消息 + 历史 + 新用户输入）        │
│  2. 调用 streamChat（带 tools）                              │
│  3. 流式输出 text delta → UI                                 │
│  4. 若返回 tool_calls：                                      │
│     a. 对每个 tool_call 求值权限                              │
│     b. allow → 执行工具                                       │
│     c. ask → UI 确认 → 执行或跳过                            │
│     d. deny → 回填拒绝消息                                   │
│     e. 将 ToolResult 回填到 Conversation                     │
│  5. 若有 tool_calls 执行过 → 回到步骤 2（继续循环）           │
│  6. 否则 → 结束当前轮次                                      │
└────────────────────────────────────────────────────────────┘
```

**中止机制**：`AbortSignal` 传入 `streamChat` 与 `ToolContext`，用户按 Esc 触发 abort。

### 4.8 终端 UI（@codedog/cli）

**Ink 组件树**：

```
<App>
  <Header />                  # 欢迎信息
  <MessageList>               # 历史消息渲染
    <UserMessage />
    <AssistantMessage />
    <ToolCallMessage />
    <ToolResultMessage />
  </MessageList>
  <StatusLine />              # 可插拔状态栏（后续迭代）
  <PromptInput />             # 多行输入、快捷键、图片粘贴
</App>
```

**Slash 命令**（MVP 子集）：

| 命令 | 动作 |
|------|------|
| `/new` | 开新对话 |
| `/resume` | 选择历史会话继续 |
| `/model` | 切换模型 / baseURL |
| `/skills` | 列出可用 skills |
| `/exit` | 退出 |

**快捷键**：

| 键 | 动作 |
|----|------|
| `Enter` | 发送 |
| `Shift+Enter` / `Ctrl+J` | 换行 |
| `Esc` | 中止当前响应 |
| `Ctrl+D` ×2 | 退出 |

### 4.9 内置工具（@codedog/cli/tools）

MVP 实现 6 个核心工具：

| 工具 | 功能 | 权限默认 |
|------|------|---------|
| `Read` | 读文件（支持图片，限制行数） | allow |
| `Write` | 写文件（需先读） | ask |
| `Edit` | 字符串替换（唯一匹配） | ask |
| `Bash` | 执行 shell 命令 | ask |
| `Grep` | ripgrep 内容搜索 | allow |
| `Glob` | 文件名 glob 匹配 | allow |

工具实现遵循 `ToolDefinition` 协议，注册到 sdk 的工具注册表。

## 5. 数据流

```
用户输入
  │
  ▼
<PromptInput> ──非 / 开头──▶ Conversation.appendUser
  │                              
  / 开头 → <CommandRouter>
  │
  ▼
AgentLoop.run(conversation)
  │
  ├─ streamChat(conversation) ──SSE──▶ UI 流式渲染
  │
  ├─ tool_calls? ──是──▶ 权限求值 ──▶ 工具执行 ──▶ 回填
  │                                              │
  │                                              ▼
  │                                        Conversation.appendToolResult
  │                                              │
  └──────────────────────────────────────────────┘
  │ (无 tool_calls)
  ▼
Conversation 持久化到 sessions/
  │
  ▼
等待下一轮输入
```

## 6. 错误处理

| 场景 | 处理 |
|------|------|
| API key 缺失 | 启动时检测，提示用户配置 `~/.codedog/settings.json` |
| 网络错误 | 指数退避重试 3 次，失败后 UI 显示错误并保留上下文 |
| 工具执行异常 | 捕获并回填 `ToolResult.error` 给 LLM，让模型决定下一步 |
| JSON 解析失败（流式） | 跳过当前 chunk，记录 warning |
| 权限拒绝 | 回填 "Permission denied" 给 LLM |
| 用户中止（Esc） | abort 请求，已生成内容保留，等待新输入 |

## 7. 测试策略

- **@codedog/core**：单元测试覆盖 settings 合并、权限求值、skill 扫描。纯逻辑，无 mock。
- **@codedog/sdk**：mock fetch 测试流式解析、agent 循环、token 估算。集成测试用真实 API（CI 跳过）。
- **@codedog/cli**：Ink `render` 快照测试组件输出，工具实现用临时目录测试 IO。
- **覆盖率目标**：core ≥ 90%，sdk ≥ 80%，cli ≥ 70%。

## 8. 开发与发布

### 本地开发

```bash
pnpm install
pnpm -r build
pnpm --filter @codedog/cli link --global   # 全局 link 测试
codedog                                      # 运行
```

### npm 发布（后续）

- `@codedog/cli` 的 `package.json` 声明 `bin: { codedog: ./bin/codedog.js }`
- 发布前 `pnpm -r build` 生成 dist/
- `prepublishOnly` 脚本跑 typecheck + lint + test

### 代码质量门禁

- `pnpm check`：typecheck + lint + format check
- Husky pre-commit：lint-staged 跑 prettier + eslint
- CI（后续）：`pnpm check && pnpm test`

## 9. 后续迭代（不在 MVP）

- MCP 协议集成
- VSCode 扩展
- 思考模式 / 推理强度控制
- 可插拔 StatusLine（module/command provider）
- 通知系统（Slack webhook 等）
- Web 搜索工具
- 多模态图片输入
- `/undo` 命令（回滚代码与对话）
