import React, { useCallback, useEffect, useRef, useState } from 'react';
import { render, Box, Text, useApp } from 'ink';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { type ConversationMessage, type ToolCall, type ModelProfile, type EnvConfig, BUILTIN_MODEL_PROFILES, saveUserSettings, findProfileByEnv, resolveActiveApiKey } from '@codedog/core';
import {
  Conversation,
  type SessionEntry,
  SessionStore,
  runAgentLoop,
} from '@codedog/sdk';
import { loadSettings } from '../settings/loader.js';
import { createToolRegistry } from '../tools/index.js';
import { Header } from '../ui/Header.js';
import { readGitBranch } from '../ui/git.js';
import { MessageList } from '../ui/MessageList.js';
import { ModelPicker } from '../ui/ModelPicker.js';
import { PromptInput } from '../ui/PromptInput.js';
import { SessionPicker } from '../ui/SessionPicker.js';
import { StatusLine } from '../ui/StatusLine.js';
import { ToolConfirm } from '../ui/ToolConfirm.js';
import { runCommand } from '../commands/router.js';

interface ToolResultEntry {
  callId: string;
  result: string;
  isError: boolean;
}

interface PendingConfirm {
  toolCall: ToolCall;
  resolve: (ok: boolean) => void;
}

type Phase = 'idle' | 'running' | 'confirming' | 'streaming' | 'resuming' | 'picking-model';

function newConversation(cwd: string): Conversation {
  const conv = new Conversation();
  conv.appendSystem(buildSystemPrompt(cwd));
  return conv;
}

const userSettingsPath = join(homedir(), '.codedog', 'settings.json');

/** 构建每个 profile 是否已配置 apiKey 的映射（供 ModelPicker 展示用） */
function buildApiKeyConfiguredMap(env: EnvConfig): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  for (const p of BUILTIN_MODEL_PROFILES) {
    if (!p.requiresApiKey) {
      map[p.name] = true;
      continue;
    }
    map[p.name] = Boolean(env.apiKeys?.[p.name]);
  }
  return map;
}

export function App(): React.ReactElement {
  const { exit } = useApp();
  const settingsRef = useRef(loadSettings());
  const toolsRef = useRef(createToolRegistry());
  const storeRef = useRef(new SessionStore());

  const [model, setModel] = useState(settingsRef.current.env.model);
  const [apiKey, setApiKey] = useState(settingsRef.current.env.apiKey);
  const [cwd, setCwd] = useState(process.cwd());
  const [branch, setBranch] = useState(() => readGitBranch(process.cwd()));
  const [conversation, setConversation] = useState<Conversation>(() => {
    const conv = newConversation(process.cwd());
    conv.initMeta(settingsRef.current.env.model, process.cwd());
    return conv;
  });
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [streamingText, setStreamingText] = useState('');
  const [pendingToolCalls, setPendingToolCalls] = useState<ToolCall[]>([]);
  const [toolResults, setToolResults] = useState<ToolResultEntry[]>([]);
  const [phase, setPhase] = useState<Phase>('idle');
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const [sessionEntries, setSessionEntries] = useState<SessionEntry[]>([]);
  const abortRef = useRef<AbortController | null>(null);

  const flushMessages = useCallback((conv: Conversation) => {
    setMessages([...conv.messages]);
  }, []);

  const persistSession = useCallback(
    async (conv: Conversation) => {
      try {
        await storeRef.current.save(conv.toJSON());
      } catch {
        // 持久化失败不阻塞对话
      }
    },
    [],
  );

  const handleToolConfirm = useCallback(
    async (toolCall: ToolCall): Promise<boolean> => {
      return new Promise<boolean>((resolve) => {
        setPhase('confirming');
        setPendingConfirm({ toolCall, resolve });
      });
    },
    [],
  );

  const runAgent = useCallback(
    async (conv: Conversation) => {
      const controller = new AbortController();
      abortRef.current = controller;
      setPhase('running');
      setStreamingText('');
      setPendingToolCalls([]);

      try {
        for await (const evt of runAgentLoop({
          env: { ...settingsRef.current.env, model },
          conversation: conv,
          tools: toolsRef.current,
          signal: controller.signal,
          onToolCall: handleToolConfirm,
        })) {
          if (evt.type === 'text') {
            setPhase('streaming');
            setStreamingText((s) => s + evt.delta);
          } else if (evt.type === 'tool_call_start') {
            setPendingToolCalls((list) => [...list, evt.toolCall]);
          } else if (evt.type === 'tool_call_result') {
            setToolResults((list) => [
              ...list,
              { callId: evt.toolCall.id, result: evt.result, isError: evt.isError },
            ]);
            setPendingToolCalls((list) => list.filter((t) => t.id !== evt.toolCall.id));
            setStreamingText('');
          } else if (evt.type === 'done') {
            break;
          }
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setToolResults((list) => [
          ...list,
          { callId: 'error', result: msg, isError: true },
        ]);
      } finally {
        setStreamingText('');
        setPendingToolCalls([]);
        setPhase('idle');
        abortRef.current = null;
        flushMessages(conv);
        void persistSession(conv);
      }
    },
    [model, handleToolConfirm, flushMessages, persistSession],
  );

  const handleResume = useCallback(async () => {
    setPhase('resuming');
    try {
      const entries = await storeRef.current.list();
      setSessionEntries(entries);
    } catch {
      setSessionEntries([]);
    }
  }, []);

  const handleSelectSession = useCallback(
    (entry: SessionEntry) => {
      storeRef.current
        .load(entry.id)
        .then((snapshot) => {
          if (!snapshot) {
            setPhase('idle');
            return;
          }
          const conv = Conversation.fromJSON(snapshot);
          setConversation(conv);
          setMessages([...conv.messages]);
          setToolResults([]);
          setStreamingText('');
          setSessionEntries([]);
          setPhase('idle');
        })
        .catch(() => setPhase('idle'));
    },
    [],
  );

  const handleCancelResume = useCallback(() => {
    setSessionEntries([]);
    setPhase('idle');
  }, []);

  const handleSelectModel = useCallback(
    (profile: ModelProfile) => {
      settingsRef.current.env.model = profile.model;
      settingsRef.current.env.baseUrl = profile.baseUrl;
      // 同步激活 apiKey（从 per-profile 映射读取）
      const activeKey = settingsRef.current.env.apiKeys?.[profile.name] ?? '';
      settingsRef.current.env.apiKey = activeKey;
      setModel(profile.model);
      setApiKey(activeKey);
      saveUserSettings(userSettingsPath, {
        env: { model: profile.model, baseUrl: profile.baseUrl, apiKey: activeKey },
      });
      setPhase('idle');
    },
    [],
  );

  const handleCancelModelPicker = useCallback(() => {
    setPhase('idle');
  }, []);

  const handleListSessions = useCallback(async () => {
    try {
      const entries = await storeRef.current.list();
      if (entries.length === 0) {
        console.log('No saved sessions.');
        return;
      }
      console.log(`Saved sessions (${entries.length}):`);
      for (const e of entries) {
        const time = new Date(e.meta.updatedAt).toISOString().replace('T', ' ').slice(0, 19);
        console.log(`  ${time}  ${e.messageCount} msgs  ${e.preview}  [${e.meta.model}]`);
      }
    } catch (err) {
      console.log(`Failed to list sessions: ${err instanceof Error ? err.message : String(err)}`);
    }
  }, []);

  const handleSubmit = useCallback(
    (text: string) => {
      const nextCwd = process.cwd();
      if (nextCwd !== cwd) {
        setCwd(nextCwd);
      }
      const nextBranch = readGitBranch(nextCwd);
      if (nextBranch !== branch) {
        setBranch(nextBranch);
      }
      const cmdResult = runCommand(text, {
        cwd: nextCwd,
        model,
        setModel: (m: string) => {
          settingsRef.current.env.model = m;
          setModel(m);
        },
        switchModelProfile: (profile: ModelProfile) => {
          settingsRef.current.env.model = profile.model;
          settingsRef.current.env.baseUrl = profile.baseUrl;
          // 切换时从 per-profile 映射读取激活 apiKey
          const activeKey = settingsRef.current.env.apiKeys?.[profile.name] ?? '';
          settingsRef.current.env.apiKey = activeKey;
          setModel(profile.model);
          setApiKey(activeKey);
          saveUserSettings(userSettingsPath, {
            env: { model: profile.model, baseUrl: profile.baseUrl, apiKey: activeKey },
          });
          return { apiKeyMissing: profile.requiresApiKey && !activeKey };
        },
        setApiKey: (value: string) => {
          settingsRef.current.env.apiKey = value;
          // 写入 per-profile 映射：按当前 env 反查 profile.name
          const profile = findProfileByEnv(settingsRef.current.env);
          const apiKeys = { ...(settingsRef.current.env.apiKeys ?? {}) };
          if (profile) {
            apiKeys[profile.name] = value;
          }
          settingsRef.current.env.apiKeys = apiKeys;
          setApiKey(value);
          saveUserSettings(userSettingsPath, {
            env: { apiKey: value, apiKeys },
          });
        },
        apiKey: resolveActiveApiKey(settingsRef.current.env),
        newConversation: () => {
          const conv = newConversation(process.cwd());
          conv.initMeta(model, process.cwd());
          setConversation(conv);
          setMessages([]);
          setToolResults([]);
        },
        listSkills: () => {
          console.log('Skills scanning not yet implemented in MVP UI.');
        },
        listSessions: handleListSessions,
      });
      if (cmdResult.kind === 'exit') {
        handleExit();
        return;
      }
      if (cmdResult.kind === 'resume') {
        void handleResume();
        return;
      }
      if (cmdResult.kind === 'pick-model') {
        setPhase('picking-model');
        return;
      }
      if (cmdResult.kind === 'handled') {
        return;
      }
      // 正常对话
      conversation.appendUser(text);
      flushMessages(conversation);
      void runAgent(conversation);
    },
    [conversation, model, cwd, branch, exit, runAgent, flushMessages, handleResume, handleListSessions],
  );

  const handleAbort = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const handleExit = useCallback(() => {
    abortRef.current?.abort();
    exit();
    // Ink 的 exit() 只卸载 React，不关闭 stdin —— 手动清理让进程退出
    const unmount = (globalThis as { __codedogUnmount?: () => void }).__codedogUnmount;
    unmount?.();
    try {
      if (process.stdin.isTTY) {
        process.stdin.setRawMode?.(false);
      }
      process.stdin.pause();
    } catch {
      // ignore
    }
    process.exit(0);
  }, [exit]);

  const handleAllow = useCallback(() => {
    if (pendingConfirm) {
      pendingConfirm.resolve(true);
      setPendingConfirm(null);
      setPhase('running');
    }
  }, [pendingConfirm]);

  const handleDeny = useCallback(() => {
    if (pendingConfirm) {
      pendingConfirm.resolve(false);
      setPendingConfirm(null);
      setPhase('running');
    }
  }, [pendingConfirm]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const busy = phase !== 'idle' && phase !== 'resuming' && phase !== 'picking-model';

  return (
    <Box flexDirection="column">
      {apiKey ? (
        <Header model={model} cwd={cwd} branch={branch} messageCount={messages.length} />
      ) : (
        <Box marginBottom={1} flexDirection="column">
          <Text dimColor>codedog · not logged in</Text>
          <Text dimColor>
            run <Text color="cyan">/config set apiKey &lt;your-key&gt;</Text> to start
          </Text>
        </Box>
      )}
      {phase === 'resuming' ? (
        <SessionPicker
          entries={sessionEntries}
          onSelect={handleSelectSession}
          onCancel={handleCancelResume}
        />
      ) : phase === 'picking-model' ? (
        <ModelPicker
          currentModel={model}
          apiKeyConfigured={buildApiKeyConfiguredMap(settingsRef.current.env)}
          onSelect={handleSelectModel}
          onCancel={handleCancelModelPicker}
        />
      ) : (
        <>
          <MessageList
            messages={messages}
            streamingText={streamingText}
            pendingToolCalls={pendingToolCalls}
            toolResults={toolResults}
          />
          {pendingConfirm ? (
            <ToolConfirm
              toolCall={pendingConfirm.toolCall}
              onAllow={handleAllow}
              onDeny={handleDeny}
            />
          ) : null}
          <StatusLine cwd={process.cwd()} model={model} busy={busy} />
          {!pendingConfirm ? (
            <PromptInput
              busy={busy}
              onSubmit={handleSubmit}
              onAbort={handleAbort}
              onExit={handleExit}
            />
          ) : null}
          <Box marginTop={1}>
            <Text dimColor>
              {busy
                ? '[Esc abort] [Ctrl+C exit]'
                : '[Enter submit] [Shift+Enter newline] [/help commands] [/resume history]'}
            </Text>
          </Box>
        </>
      )}
    </Box>
  );
}

function buildSystemPrompt(cwd: string): string {
  return `You are codedog, a terminal-native AI coding assistant.

Working directory: ${cwd}

You have access to tools: Read, Write, Edit, Bash, Grep, Glob.
- Use Read before editing a file.
- Use Edit for targeted string replacements (old_string must be unique).
- Use Bash for shell commands.
- Keep responses concise.

When you need to modify files, explain what you're doing then call the tool.`;
}

export function main(): void {
  const wasRaw = process.stdin.isRaw ?? false;
  if (process.stdin.isTTY) {
    process.stdin.setRawMode?.(true);
  }
  process.stdin.resume();

  const cleanup = () => {
    try {
      if (process.stdin.isTTY) {
        process.stdin.setRawMode?.(wasRaw);
      }
      process.stdin.pause();
    } catch {
      // ignore
    }
  };

  // Ink 的 exit() 只卸载 React，不关闭 stdin —— 需手动清理才能让进程退出
  process.on('exit', cleanup);
  process.on('SIGINT', () => {
    cleanup();
    process.exit(0);
  });
  process.on('SIGTERM', () => {
    cleanup();
    process.exit(0);
  });

  const { unmount } = render(React.createElement(App));

  // 兜底：若 React 卸载后进程仍未退出，强制退出
  //（例如 stdin 残留 data 监听导致 process 不退出）
  setTimeout(() => {
    // no-op: 作为 watchdog 占位，实际退出由 exit() / 信号处理触发
  }, 0).unref?.();

  // 暴露 unmount 给 exit 回调使用（通过闭包）
  (globalThis as { __codedogUnmount?: () => void }).__codedogUnmount = unmount;
}
