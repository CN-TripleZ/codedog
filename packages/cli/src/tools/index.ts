import type { ToolDefinition } from '@codedog/core';
import { ToolRegistry } from '@codedog/sdk';
import { readTool } from './read.js';
import { writeTool, editTool } from './write-edit.js';
import { bashTool } from './bash.js';
import { grepTool } from './grep.js';
import { globTool } from './glob.js';

export { readTool, writeTool, editTool, bashTool, grepTool, globTool };

/**
 * 创建并注册所有内置工具。
 */
export function createToolRegistry(): ToolRegistry {
  const registry = new ToolRegistry();
  registry.register(readTool as ToolDefinition);
  registry.register(writeTool as ToolDefinition);
  registry.register(editTool as ToolDefinition);
  registry.register(bashTool as ToolDefinition);
  registry.register(grepTool as ToolDefinition);
  registry.register(globTool as ToolDefinition);
  return registry;
}
