import { useEffect, useState } from 'react';
import type { AnswerTurn, CreateTurn, ImageResult, InputAnswer, Turn } from '../shared/turn.ts';

export type Entry = {
  id: string;
  prompt: string;
  reference?: ImageResult;
  createdAt?: number;
  turn?: Turn;
};

type Command = { kind: 'create'; body: CreateTurn }
  | { kind: 'answer'; turnId: string; body: AnswerTurn };

export type ThreadSession = {
  id: string;
  createdAt: number;
  updatedAt: number;
  entries: Entry[];
  command?: Command;
};

type Store = {
  activeId: string;
  sessions: ThreadSession[];
};

const STORE_KEY = 'stillroom.sessions.v2';
const LEGACY_KEY = 'stillroom.thread.v1';

function makeEmptySession(): ThreadSession {
  const now = Date.now();
  return { id: crypto.randomUUID(), createdAt: now, updatedAt: now, entries: [] };
}

function readStorage(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    try {
      return sessionStorage.getItem(key);
    } catch {
      return null;
    }
  }
}

function writeStorage(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    try {
      sessionStorage.setItem(key, value);
    } catch {
      // Storage errors should not interrupt the active studio session.
    }
  }
}

function loadStore(): Store {
  try {
    const raw = readStorage(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Store | null;
      if (parsed && Array.isArray(parsed.sessions) && parsed.sessions.length > 0) {
        const hasActive = parsed.sessions.some((s) => s.id === parsed.activeId);
        return {
          activeId: hasActive ? parsed.activeId : parsed.sessions[0].id,
          sessions: parsed.sessions,
        };
      }
    }
  } catch {
    // Ignore malformed persisted store and migrate/re-initialize cleanly.
  }

  try {
    const legacyRaw = sessionStorage.getItem(LEGACY_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw) as { entries?: Entry[]; command?: Command } | null;
      if (legacy && Array.isArray(legacy.entries) && legacy.entries.length > 0) {
        const now = Date.now();
        const migrated: ThreadSession = {
          id: crypto.randomUUID(),
          createdAt: now,
          updatedAt: now,
          entries: legacy.entries,
          command: legacy.command,
        };
        return { activeId: migrated.id, sessions: [migrated] };
      }
    }
  } catch {
    // Legacy storage unavailable or malformed.
  }

  const fresh = makeEmptySession();
  return { activeId: fresh.id, sessions: [fresh] };
}

async function loadTurn(path: string, signal: AbortSignal, body?: CreateTurn | AnswerTurn): Promise<Turn> {
  const response = await fetch('/api/turns' + path, body ? {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  } : { signal });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data?.id) {
    throw new Error(data?.error ?? 'The app could not reach the server. Reconnect to try again.');
  }
  return data as Turn;
}

export function useThread() {
  const [store, setStore] = useState<Store>(loadStore);
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [checking, setChecking] = useState(false);

  const currentSession = store.sessions.find((s) => s.id === store.activeId) ?? store.sessions[0];
  const activeId = currentSession.id;
  const entries = currentSession.entries;
  const command = currentSession.command;
  const active = entries.at(-1)?.turn;
  const problem = problems[activeId] ?? '';
  const isRunning = active?.state === 'queued' || active?.state === 'generating';
  const observed = isRunning || checking ? active : undefined;

  // Sessions shown in sidebar history (non-empty, sorted newest first)
  const history = store.sessions
    .filter((s) => s.entries.length > 0)
    .sort((a, b) => b.updatedAt - a.updatedAt);

  useEffect(() => {
    writeStorage(STORE_KEY, JSON.stringify(store));
  }, [store]);

  useEffect(() => {
    if ((!command && !observed) || problem) return;

    const sessionId = activeId;
    const controller = new AbortController();
    let path = '';
    if (command?.kind === 'answer') path = '/' + encodeURIComponent(command.turnId) + '/answers';
    else if (!command && observed) path = '/' + encodeURIComponent(observed.id);

    const timer = window.setTimeout(async () => {
      try {
        const turn = await loadTurn(path, controller.signal, command?.body);
        if (controller.signal.aborted) return;

        const retryAnswer = command?.kind === 'answer' && turn.retryInputId === command.body.inputRequestId;
        if (retryAnswer) {
          setProblems((prev) => ({
            ...prev,
            [sessionId]: turn.detail ?? 'Reconnect to resume with your saved answer.',
          }));
        }
        setChecking(false);
        setStore((current) => ({
          ...current,
          sessions: current.sessions.map((session) => {
            if (session.id !== sessionId) return session;
            return {
              ...session,
              updatedAt: Date.now(),
              entries: session.entries.map((entry, index) => (
                index === session.entries.length - 1 ? { ...entry, turn } : entry
              )),
              command: retryAnswer ? command : undefined,
            };
          }),
        }));
      } catch (error) {
        if (controller.signal.aborted) return;
        setProblems((prev) => ({
          ...prev,
          [sessionId]: error instanceof Error && error.name !== 'TypeError'
            ? error.message
            : 'Connection lost. Reconnect to continue with the same run.',
        }));
      }
    }, command || checking ? 0 : 2_000);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [activeId, command, observed, problem, checking]);

  function setSessionProblem(sessionId: string, msg: string) {
    setProblems((prev) => {
      if (!msg) {
        const next = { ...prev };
        delete next[sessionId];
        return next;
      }
      return { ...prev, [sessionId]: msg };
    });
  }

  function submit(prompt: string, reference?: ImageResult) {
    if (command || isRunning || active?.state === 'needs_input') return;
    const key = crypto.randomUUID();
    const now = Date.now();
    setSessionProblem(activeId, '');
    setStore((current) => ({
      ...current,
      sessions: current.sessions.map((session) => {
        if (session.id !== activeId) return session;
        return {
          ...session,
          updatedAt: now,
          entries: [...session.entries, { id: key, prompt, reference, createdAt: now }],
          command: {
            kind: 'create',
            body: {
              key,
              prompt,
              conversationId: active?.conversationId,
              artifactId: reference?.artifactId,
              imagePolicy: 'assignment-v1',
            },
          },
        };
      }),
    }));
  }

  function answer(inputRequestId: string, value: InputAnswer) {
    if (!active || active.state !== 'needs_input' || command) return;
    setSessionProblem(activeId, '');
    setStore((current) => ({
      ...current,
      sessions: current.sessions.map((session) => {
        if (session.id !== activeId) return session;
        return {
          ...session,
          updatedAt: Date.now(),
          command: {
            kind: 'answer',
            turnId: active.id,
            body: { key: crypto.randomUUID(), inputRequestId, answer: value },
          },
        };
      }),
    }));
  }

  function reconnect() {
    setSessionProblem(activeId, '');
    if (!command) setChecking(true);
  }

  function newThread() {
    setChecking(false);
    setStore((current) => {
      const existingEmpty = current.sessions.find((s) => s.entries.length === 0);
      if (existingEmpty) {
        return {
          activeId: existingEmpty.id,
          sessions: current.sessions.filter((s) => s.entries.length > 0 || s.id === existingEmpty.id),
        };
      }
      const fresh = makeEmptySession();
      return {
        activeId: fresh.id,
        sessions: [fresh, ...current.sessions.filter((s) => s.entries.length > 0)],
      };
    });
  }

  function selectSession(sessionId: string) {
    if (sessionId === activeId) return;
    setChecking(false);
    setStore((current) => {
      if (!current.sessions.some((s) => s.id === sessionId)) return current;
      return {
        activeId: sessionId,
        sessions: current.sessions.filter((s) => s.entries.length > 0 || s.id === sessionId),
      };
    });
  }

  function deleteSession(sessionId: string) {
    setChecking(false);
    setSessionProblem(sessionId, '');
    setStore((current) => {
      const remaining = current.sessions.filter((s) => s.id !== sessionId);
      if (remaining.length === 0) {
        const fresh = makeEmptySession();
        return { activeId: fresh.id, sessions: [fresh] };
      }
      const nextActiveId = current.activeId === sessionId ? remaining[0].id : current.activeId;
      return { activeId: nextActiveId, sessions: remaining };
    });
  }

  return {
    activeId,
    entries,
    history,
    command,
    active,
    isRunning,
    checking,
    problem,
    submit,
    answer,
    reconnect,
    newThread,
    selectSession,
    deleteSession,
  };
}
