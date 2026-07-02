# 动态 Banner 设计

**日期**：2026-07-02
**状态**：设计待审
**范围**：替换 `packages/cli/src/ui/Header.tsx` 的静态实现为动态 banner

## 目标

将启动时的静态 ASCII 头部升级为动态 banner，提供：
1. **随机变换内容**：从一组 banner 变体中随机选取，每次启动不同
2. **开场动画**：逐行绘制图案 + 状态面板淡入，营造仪式感
3. **状态化内容**：实时显示 model / cwd / git 分支 / 会话消息数

## 非目标

- 不引入额外 npm 依赖（动画用原生 React state + setTimeout 实现）
- 不做持续微动效（开场动画落定后进入静态，避免干扰对话）
- 不显示 token 用量、时间、会话 ID ��扩展字段（MVP 范围外）

## 布局

### 宽屏模式（终端宽度 ≥ 90 列）：左右并排

```
   / \__                              ┌─ 状态 ─────────────┐
  (    @\___                          │ model  deepseek-v3 │
  /         O                         │ cwd    ~/codedog   │
 /   (_____ /                         │ branch feat/banner │
/_____/   U                           │ msgs   12          │
  码狗 Code Dog                       └─────────────────────┘
  AI 智能助手
```

- 左侧：ASCII 图案（5 行）+ 品牌标题（2 行），共 ~7 行
- 右侧：状态面板，与图案顶部对齐，纵向堆叠 4 个字段
- 面板使用 ink 内置 `<Box borderStyle="single">`，`dimColor` 边框

### 窄屏模式（终端宽度 < 90 列）：上下堆叠

```
   / \__
  (    @\___
  /         O
 /   (_____ /
/_____/   U
  码狗 Code Dog · AI 智能助手
  model: deepseek-v3 · cwd: ~/codedog
  branch: feat/banner · msgs: 12
```

- 图案在上方
- 状态压缩为 2 行 inline 文本，`key: value` 用 ` · ` 分隔，避免边框溢出

### 配色

| 元素 | 颜色 |
|------|------|
| ASCII 图案 | `yellow`（保留现有金黄） |
| 品牌标题 "码狗 Code Dog" | `bold cyan` |
| 副标题 "AI 智能助手" | `dimColor` |
| 状态面板边框 | `dimColor` |
| 状态字段名 | `dimColor` |
| 状态字段值 | `cyan` |

## 组件结构

```
Header (容器，职责：布局编排 + 宽度检测)
├── BannerArt        // ASCII 图案 + 开场逐行动画
├── BrandTitle       // 品牌标题与副标题
└── StatusPanel      // 状态面板，响应式（并排 / 堆叠）
    ├── 字段渲染（model/cwd/branch/msgs）
    └── 宽度检测 → 选择布局模式
```

各组件职责单一、可独立测试。`Header` 不承载字段渲染逻辑，只决定布局。

## 数据流

### Props

```typescript
interface HeaderProps {
  model: string;
  cwd: string;
  branch: string;
  messageCount: number;
}
```

`App` 负责在每轮对话开始时刷新 `cwd` 和 `branch`（见下文"状态刷新"），传入 Header。

### 状态刷新策略

- `model`：沿用 App 现有 `model` state
- `messageCount`：沿用 App 现有 `messages.length`
- `cwd` + `branch`：在 `handleSubmit` 入口读取一次，覆盖缓存

读取 `branch` 的实现：

```typescript
// packages/cli/src/ui/git.ts（新增）
export function readGitBranch(cwd: string): string {
  try {
    const { execSync } = require('node:child_process');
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
```

使用 `execSync` 同步调用以简化流程（启动时一次性，开销可忽略）。非 git 仓库返回 `(no-git)`，分离头返回 `(detached)`。

## 开场动画

### 实现方式

使用 React state + `setTimeout` 逐行推进图案，无额外依赖。

```typescript
function useReveal(totalLines: number, lineDelay = 80): { visibleLines: number; done: boolean } {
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
```

### 动画流程

1. 启动时 `visibleLines` 从 0 递增到图案总行数（5 行），每行延迟 80ms
2. 图案绘制完成后（~400ms），状态面板淡入（通过 `done` flag 控制渲染）
3. 总时长 ~600ms（含 200ms 面板淡入缓冲）
4. 动画完成后进入静态，后续状态更新只刷新字段内容，**不重播动画**

### 动画期间的状态更新

若动画播放期间 `model`/`msgs` 等字段变化（如恢复会话），状态面板延迟到动画完成后才首次渲染，避免动画期间内容闪烁。

## 随机 Banner 变体

### 变体集合

定义一组 banner 变体，每个变体包含图案和标题：

```typescript
interface BannerVariant {
  art: string;       // 多行 ASCII 字符串
  title: string;     // 主标题
  subtitle?: string; // 副标题（默认 "AI 智能助手"）
}
```

MVP 只包含 1 个变体（现有 ASCII 小狗）。`BannerVariant` 接口与 `pickVariant` 函数框架就绪，便于后续直接追加变体。追加新变体时只需在数组中增加条目，无需改动其他代码。

### 选取逻辑

```typescript
function pickVariant(): BannerVariant {
  const variants: BannerVariant[] = [...];
  return variants[Math.floor(Math.random() * variants.length)];
}
```

在 `BannerArt` 初始化时（`useState(pickVariant)`）选取一次，整个会话期间不变。

## 错误处理

- `readGitBranch` 失败时返回 `(no-git)`，不抛错
- 终端宽度检测使用 `process.stdout.columns`，无法获取时默认按宽屏处理（≥ 90）
- 动画定时器在组件卸载时清理（`useEffect` 返回值）

## 测试策略

- `useReveal` hook：单元测试覆盖 0 → N 行推进、卸载清理
- `pickVariant`：测试返回值在变体集合内
- `readGitBranch`：在非 git 目录测试返回 `(no-git)`
- 组件渲染：宽屏/窄屏两种模式快照测试
- 状态面板：字段值变化时正确刷新

## 文件改动清单

| 文件 | 改动 |
|------|------|
| `packages/cli/src/ui/Header.tsx` | 重写为容器组件，拆分子组件 |
| `packages/cli/src/ui/BannerArt.tsx` | 新增：图案 + 开场动画 |
| `packages/cli/src/ui/BrandTitle.tsx` | 新增：品牌标题 |
| `packages/cli/src/ui/StatusPanel.tsx` | 新增：状态面板 + 响应式 |
| `packages/cli/src/ui/useReveal.ts` | 新增：逐行展开 hook |
| `packages/cli/src/ui/bannerVariants.ts` | 新增：banner 变体集合 |
| `packages/cli/src/ui/git.ts` | 新增：readGitBranch |
| `packages/cli/src/app/index.tsx` | 修改：传入 cwd/branch/msgs，handleSubmit 刷新分支 |

## 开放问题

无。备用变体作为未来扩展点，接口已就绪，不在本次 MVP 范围内实现。
