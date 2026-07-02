# model 命令列表配置 · 设计文档

> 状态：Draft · 创建日期：2026-07-02
> 关联：[codedog CLI 设计文档](./2026-07-01-codedog-cli-design.md)

## 1. 背景与目标

当前 `/model` 命令（`packages/cli/src/commands/router.ts:40-47`）仅支持两种行为：

- `/model` 打印当前模型名
- `/model <name>` 直接把字符串写入运行时内存的 `settingsRef.current.env.model`（`packages/cli/src/app/index.tsx:194-197`）

存在三个问题：

1. 用户不知道有哪些可用模型，每次都要手敲完整模型名
2. 切换只改内存，重启后丢失
3. 切换模型时往往 `baseUrl`/`apiKey` 也要一起换，但 `/model` 只能改 `model` 字段

**本次目标**：让 `/model` 能展示一份预置模型清单，用户用序号或名称切换；切换时一并设置 `model`/`baseUrl`，并回写用户级 `~/.codedog/settings.json` 持久化；首次切换到某模型若 `apiKey` 缺失，提示用户输入并保存。

## 2. 非目标

- 不做交互式箭头键选择器（保持最小改动，后续可加）
- 不做多协议抽象（仍只支持 OpenAI 兼容协议）
- 不做模型连通性探测（避免启动延迟与额外依赖）
- 不做 `/model add` 自定义添加（预置清单 + 直接编辑 settings.json 已够用）

## 3. 预置模型清单

内置一个 `ModelProfile` 常量表，每项包含 `name`/`model`/`baseUrl`/`requiresApiKey`：

| 序号 | name (展示/切换用) | model (API 实参) | baseUrl | 来源 |
|------|------|------|---------|------|
| 1 | `deepseek` | `deepseek-chat` | `https://api.deepseek.com` | DeepSeek 官方 |
| 2 | `siliconflow` | `Qwen/Qwen2.5-7B-Instruct` | `https://api.siliconflow.cn/v1` | 硅基流动免费模型 |

说明：
- `deepseek` 保持当前默认，行为不变
- `siliconflow` 使用硅基流动（SiliconFlow）提供的免费推理 API，模型走 `Qwen/Qwen2.5-7B-Instruct`，OpenAI 兼容协议
- `requiresApiKey` 两项都为 `true`；`apiKey` 不预置，由用户首次切换时输入
- 序号在清单中稳定，`/model 1` 等价于 `/model deepseek`

## 4. 数据结构

### 4.1 `ModelProfile`（core 包新增）

位置：`packages/core/src/settings/models.ts`（新文件）

```ts
export interface ModelProfile {
  /** 展示名，也是 /model <name> 的匹配键 */
  name: string;
  /** API 请求体里的 model 字段 */
  model: string;
  /** OpenAI 兼容 endpoint */
  baseUrl: string;
  /** 是否需要 apiKey（Ollama 本地部署为 false，预置两项均为 true）*/
  requiresApiKey: boolean;
  /** 一句话描述，列表展示用 */
  description: string;
}

export const BUILTIN_MODEL_PROFILES: ModelProfile[] = [
  {
    name: 'deepseek',
    model: 'deepseek-chat',
    baseUrl: 'https://api.deepseek.com',
    requiresApiKey: true,
    description: 'DeepSeek 官方',
  },
  {
    name: 'siliconflow',
    model: 'Qwen/Qwen2.5-7B-Instruct',
    baseUrl: 'https://api.siliconflow.cn/v1',
    requiresApiKey: true,
    description: '硅基流动免费模型',
  },
];
```

放在 core 包是为了：后续 sdk/其它消费者可复用，且便于单独单测。

### 4.2 `EnvConfig` 与 `UserSettings` 不变

现有结构（`packages/core/src/settings/index.ts:3-15`）已足够：`env.model` / `env.baseUrl` / `env.apiKey` 三字段齐全，预置清单不进 `settings.json`，只在代码里常量定义。`DEFAULT_SETTINGS` 保持 DeepSeek 默认不变。

## 5. 用户交互

### 5.1 `/model`（无参数）

打印当前模型 + 可选清单：

```
current model: deepseek-chat (deepseek)

Available models:
  [1] deepseek     deepseek-chat              DeepSeek 官方
  [2] siliconflow  Qwen/Qwen2.5-7B-Instruct   硅基流动免费模型

Switch with: /model <name|index>
```

当前模型若不在预置清单内（用户手配过别的），顶部仍显示 `current model: <model> (unknown profile)`，清单内不标 `(current)`。
当前模型在清单内时，顶部显示 `current model: deepseek-chat (deepseek)`，并在清单对应行末尾追加 `(current)`。
清单内其余行不追加任何标记。

### 5.2 `/model <name|index>`

解析规则：

1. 若参数是纯数字且落在 `[1, BUILTIN_MODEL_PROFILES.length]`，按序号取
2. 否则按 `name` 字段精确匹配（大小写敏感）
3. 都不匹配（含数字越界如 `/model 0`、`/model 99`，以及空字符串、未知 name）→ 打印 `unknown model: <arg>. Try /model to list.` 后返回 `handled`

匹配成功后的动作见 §6。

### 5.3 `/model help`（可选，顺带支持）

等价于 `/model`，打印清单。`/help` 文本里 `/model` 行更新为 `/model [name|index]  show or switch model`，并新增 `/config set <key> <value>  set config (apiKey)` 一行。

## 6. 切换流程

匹配到 `ModelProfile p` 后：

1. **更新运行时 settings**：`settingsRef.current.env.model = p.model`、`baseUrl = p.baseUrl`（`apiKey` 暂不动）
2. **触发 React state**：`setModel(p.model)` 让 StatusLine 即时刷新
3. **持久化**：把 `{ env: { model: p.model, baseUrl: p.baseUrl } }` 深合并写入 `~/.codedog/settings.json`
4. **apiKey 缺失处理**（见 §7）
5. 打印确认：`model set to: <p.model> (<p.name>)`

`~/.codedog` 目录可能不存在，写入前 `mkdir -p`。写入策略：读现有 JSON → `deepMerge` 覆盖 → 写回（保持其它字段如 permissions/skills 不丢失）。

## 7. apiKey 缺失提示

若 `p.requiresApiKey === true` 且当前 `settingsRef.current.env.apiKey` 为空：

```
model set to: Qwen/Qwen2.5-7B-Instruct (siliconflow)
API key not set for siliconflow.
Get one at https://cloud.siliconflow.cn/, then run:
  /config set apiKey <your-key>
Or set env: CODEDOG_API_KEY=<your-key>
```

**本次不实现交互式输入**——因为 Ink 的 `PromptInput` 当前只在主输入流工作，斜杠命令处理过程中无法阻塞等待二次输入。降级为提示用户用 `/config set apiKey`（见 §11）或环境变量补全。这是有意为之的范围控制，避免引入新的输入状态机。

若 `apiKey` 已存在，则额外打印 `apiKey: configured`（不显示任何 key 片段，避免泄露到终端历史/日志）。用户若想验证 key 是否有效，需自行发起一次对话——本次不做连通性探测。

## 8. 配置回写实现

### 8.1 `saveUserSettings`（core 包新增）

位置：`packages/core/src/settings/persist.ts`（新文件）

```ts
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { type UserSettings, deepMerge } from './index.js';

export function saveUserSettings(
  filePath: string,
  patch: UserSettings,
): void {
  let current: UserSettings = {};
  try {
    current = JSON.parse(readFileSync(filePath, 'utf-8')) as UserSettings;
  } catch {
    /* file not exist or invalid, start from empty */
  }
  const merged = deepMerge(current, patch);
  mkdirSync(dirname(filePath), { recursive: true });
  writeFileSync(filePath, JSON.stringify(merged, null, 2) + '\n', 'utf-8');
}
```

`deepMerge` 已在 `packages/core/src/settings/index.ts:47` 存在，直接复用。`patch` 参数类型为 `UserSettings`（即 `{ env?: Partial<EnvConfig>, permissions?, skills? }`），调用方传 `{ env: { model, baseUrl } }` 形式——`Partial<EnvConfig>` 允许只给 `model`/`baseUrl` 不给 `apiKey`，`deepMerge` 会保留原 `apiKey` 与 permissions/skills 不变。

### 8.2 CLI 侧调用

`CommandContext`（`packages/cli/src/commands/router.ts:7-14`）扩展，最终形态见 §11.3，此处仅列出与 `/model` 相关的字段：

```ts
export interface CommandContext {
  // ... 其它字段见 §11.3
  model: string;
  /** 切换到预置 profile：更新 model+baseUrl、持久化、返回是否缺 apiKey */
  switchModelProfile: (profile: ModelProfile) => { apiKeyMissing: boolean };
  // ...
}
```

`switchModelProfile` 在 `app/index.tsx` 里实现，封装 §6 的 1-3 步，返回 `apiKeyMissing` 供 router 打印提示。`setApiKey`/`apiKey` 字段在 §11.3 一并定义。

## 9. 测试策略

| 层 | 测试内容 | 位置 |
|----|---------|------|
| core | `BUILTIN_MODEL_PROFILES` 字段完整性（name/model/baseUrl 非空、name 唯一） | `packages/core/src/settings/models.test.ts` |
| core | `saveUserSettings` 深合并正确（保留其它字段、覆盖指定字段、文件不存在时创建） | `packages/core/src/settings/persist.test.ts` |
| cli | router 对 `/model`、`/model 2`、`/model deepseek`、`/model unknown`、`/model 99`、`/model 0` 的分支 | `packages/cli/src/commands/router.test.ts` |
| cli | router 对 `/config set apiKey xxx`、`/config set apiKey`（缺值）、`/config get apiKey`、`/config set unknown xxx` 的分支 | `packages/cli/src/commands/router.test.ts` |

router 测试用 mock `CommandContext`，断言 `switchModelProfile` / `setApiKey` 被调用、控制台输出文本。不真实写文件。

## 10. 影响面

修改文件：
- `packages/core/src/settings/models.ts`（新）
- `packages/core/src/settings/persist.ts`（新）
- `packages/core/src/settings/index.ts`（导出 models/persist）
- `packages/cli/src/commands/router.ts`（model 分支重写 + 新增 config 分支 + context 扩展）
- `packages/cli/src/app/index.tsx`（实现 `switchModelProfile` 与 `setApiKey` 并传入 router）

新增测试：`packages/core/src/settings/models.test.ts`、`packages/core/src/settings/persist.test.ts`、`packages/cli/src/commands/router.test.ts`。

不修改：`packages/sdk`（`streamChat` 接口不变，仍吃 `env.model/baseUrl/apiKey`）、`loader.ts`（加载逻辑不变）、`DEFAULT_SETTINGS`（默认不变）。

## 11. `/config` 命令（配套实现）

为让 §7 提示的 `/config set apiKey` 真正可用，本次顺带实现一个最小的 `/config` 命令，**仅支持 `apiKey` 一个键**。不做通用 key-value 框架，避免范围蔓延。

### 11.1 语法

```
/config set apiKey <value>   设置 apiKey，回写 ~/.codedog/settings.json
/config get apiKey          显示 apiKey 状态（configured / not set，不回显明文）
/config                      打印可用子命令
/config <其它>               unknown config command: <arg>
```

### 11.2 行为

**`/config set apiKey <value>`**：
1. 调用 `ctx.setApiKey(value)`，该回调在 `app/index.tsx` 里实现：
   - `settingsRef.current.env.apiKey = value`
   - 调用 `saveUserSettings(userSettingsPath, { env: { apiKey: value } })` 持久化
   - 注意：`saveUserSettings` 的 `deepMerge` 会保留现有 `env.model`/`env.baseUrl`，只覆盖 `apiKey`
2. 打印 `apiKey set and saved to ~/.codedog/settings.json`
3. **不回显 value 明文**（避免进入终端历史/日志）

**`/config get apiKey`**：
- 若 `settingsRef.current.env.apiKey` 非空，打印 `apiKey: configured`
- 否则打印 `apiKey: not set`
- 不回显明文

**`/config set apiKey`（缺 value）**：
- 打印 `usage: /config set apiKey <value>` 并返回 `handled`

**`/config set <otherKey> ...`**：
- 打印 `only apiKey is supported in this version` 并返回 `handled`

### 11.3 `CommandContext` 扩展

```ts
export interface CommandContext {
  cwd: string;
  model: string;
  setModel: (m: string) => void;
  switchModelProfile: (profile: ModelProfile) => { apiKeyMissing: boolean };
  /** 设置 apiKey 并持久化到用户级 settings.json */
  setApiKey: (value: string) => void;
  /** 读取当前 apiKey（供 /config get 用，不回显明文，router 只判断空/非空） */
  apiKey: string;
  newConversation: () => void;
  listSkills: () => void;
  listSessions: () => Promise<void>;
}
```

router 对 `/config` 的解析：拆出 `<subcommand>` 与 `<key>`，按 §11.2 分支处理。`/help` 文本新增 `/config set <key> <value>  set config (apiKey)` 一行。

### 11.4 用户级 settings 路径

`app/index.tsx` 在初始化时计算 `userSettingsPath = join(homedir(), '.codedog', 'settings.json')`，供 `switchModelProfile` 与 `setApiKey` 共用。不暴露为配置项。
