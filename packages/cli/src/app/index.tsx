import React, { useCallback, useEffect, useRef, useState } from 'react';
import { render, Box, Text, useApp } from 'ink';
import type { ConversationMessage, ToolCall } from '@codedog/core';
import { Conversation, runAgentLoop } from '@codedog/sdk';
import { loadSettings } from '../settings/loader.js';
import { createToolRegistry } from '../tools/index.js';
import { Header } from '../ui/Header.js';
import { MessageList } from '../ui/MessageList.js';
import { PromptInput } from '../ui/PromptInput.js';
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

type Phase = 'idle' | 'running' | 'confirming' | 'streaming';

export function App(): React.ReactElement {
  const { exit } = useApp();
  const settingsRef = useRef(loadSettings());
  const toolsRef = useRef(createToolRegistry());
  const [model, setModel] = useState(settingsRef.current.env.model);
  const [conversation, setConversation] = useState(() => {
    const conv = new Conversation();
    conv.appendSystem(buildSystemPrompt(process.cwd()));
    return conv;
  });
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [streamingText, setStreamingText] = useState('');
  const [pendingToolCalls, setPendingToolCalls] = useState<ToolCall[]>([]);
  const [toolResults, setToolResults] = useState<ToolResultEntry[]>([]);
  const [phase, setPhase] = useState<Phase>('idle');
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const flushMessages = useCallback((conv: Conversation) => {
    setMessages([...conv.messages]);
  }, []);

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
      }
    },
    [model, handleToolConfirm, flushMessages],
  );

  const handleSubmit = useCallback(
    (text: string) => {
      // slash 命令
      const cmdResult = runCommand(text, {
        cwd: process.cwd(),
        model,
        setModel: (m: string) => {
          settingsRef.current.env.model = m;
          setModel(m);
        },
        newConversation: () => {
          const conv = new Conversation();
          conv.appendSystem(buildSystemPrompt(process.cwd()));
          setConversation(conv);
          setMessages([]);
          setToolResults([]);
        },
        listSkills: () => {
          console.log('Skills scanning not yet implemented in MVP UI.');
        },
      });
      if (cmdResult.kind === 'exit') {
        exit();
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
    [conversation, model, exit, runAgent, flushMessages],
  );

  const handleAbort = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const handleExit = useCallback(() => {
    abortRef.current?.abort();
    exit();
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

  // 清理：组件卸载时 abort
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const busy = phase !== 'idle';

  return (
    <Box flexDirection="column">
      <Header model={model} />
      <MessageList
        messages={messages}
        streamingText={streamingText}
        pendingToolCalls={pendingToolCalls}
        toolResults={toolResults}
      />
      {pendingConfirm ? (
        <ToolConfirm toolCall={pendingConfirm.toolCall} onAllow={handleAllow} onDeny={handleDeny} />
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
          {busy ? '[Esc abort] [Ctrl+C exit]' : '[Enter submit] [Shift+Enter newline] [/help commands]'}
        </Text>
      </Box>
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
  // 确保 stdin 是 raw 模式（让 PromptInput 收到按键事件）
  if (process.stdin.isTTY) {
    process.stdin.setRawMode?.(true);
  }
  process.stdin.resume();
  render(React.createElement(App));
}
