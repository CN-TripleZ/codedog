# codedog

Terminal-native AI coding assistant（终端原生 AI 编码助手）。

## 环境要求

- **Node.js >= 22**（项目 `engines.node` 声明；pnpm 11 及 `node:sqlite` 等内置模块依赖此版本）
- **pnpm 9.12.0**（通过 corepack 激活，版本由 `packageManager` 字段锁定）

## 安装

```bash
# 1. 使用 nvm 安装并切换到 Node 22
nvm install 22
nvm use 22
nvm alias default 22

# 2. 启用 corepack 并激活项目声明的 pnpm 版本
corepack enable
corepack prepare pnpm@9.12.0 --activate

# 3. 安装依赖
pnpm install

# 4. 构建所有 workspace 包（core / sdk / cli）
pnpm build
```

## 配置

通过环境变量配置模型与 API 凭证：

```bash
export CODEDOG_MODEL=deepseek-v4-flash
export CODEDOG_BASE_URL=https://api.deepseek.com
export CODEDOG_API_KEY=sk-xxx
```

## 运行

```bash
node packages/cli/bin/codedog.js
```
