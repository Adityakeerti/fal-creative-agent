import { useEffect, useState } from 'react';
import type { AnswerTurn, CreateTurn, ImageResult, InputAnswer, Turn } from '../shared/turn.ts';

type Entry = { id: string; prompt: string; reference?: ImageResult; turn?: Turn };
type Command = { kind: 'create'; body: CreateTurn }
  | { kind: 'answer'; turnId: string; body: AnswerTurn };
type Session = { entries: Entry[]; command?: Command };

const SESSION_KEY = 'stillroom.thread.v1';

function loadSession(): Session {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) ?? 'null') as Session | null;
    if (saved && Array.isArray(saved.entries)) return saved;
  } catch {
    // The current thread remains usable when browser storage is unavailable.
  }
  return { entries: [] };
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
  const [session, setSession] = useState(loadSession);
  const [problem, setProblem] = useState('');
  const [checking, setChecking] = useState(false);
  const active = session.entries.at(-1)?.turn;
  const isRunning = active?.state === 'queued' || active?.state === 'generating';
  const observed = isRunning || checking ? active : undefined;
  const { command } = session;

  useEffect(() => {
    try {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
      // A storage error should not interrupt the current run.
    }
  }, [session]);

  useEffect(() => {
    if ((!command && !observed) || problem) return;

    const controller = new AbortController();
    let path = '';
    if (command?.kind === 'answer') path = '/' + encodeURIComponent(command.turnId) + '/answers';
    else if (!command && observed) path = '/' + encodeURIComponent(observed.id);

    const timer = window.setTimeout(async () => {
      try {
        const turn = await loadTurn(path, controller.signal, command?.body);
        if (controller.signal.aborted) return;

        const retryAnswer = command?.kind === 'answer' && turn.retryInputId === command.body.inputRequestId;
        if (retryAnswer) setProblem(turn.detail ?? 'Reconnect to resume with your saved answer.');
        setChecking(false);
        setSession((current) => ({
          entries: current.entries.map((entry, index) => index === current.entries.length - 1
            ? { ...entry, turn }
            : entry),
          command: retryAnswer ? command : undefined,
        }));
      } catch (error) {
        if (controller.signal.aborted) return;
        setProblem(error instanceof Error && error.name !== 'TypeError'
          ? error.message
          : 'Connection lost. Reconnect to continue with the same run.');
      }
    }, command || checking ? 0 : 2_000);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [command, observed, problem, checking]);

  function submit(prompt: string, reference?: ImageResult) {
    if (command || isRunning || active?.state === 'needs_input') return;
    const key = crypto.randomUUID();
    setProblem('');
    setSession({
      entries: [...session.entries, { id: key, prompt, reference }],
      command: { kind: 'create', body: {
        key, prompt, conversationId: active?.conversationId,
        artifactId: reference?.artifactId, imagePolicy: 'assignment-v1',
      } },
    });
  }

  function answer(inputRequestId: string, value: InputAnswer) {
    if (!active || active.state !== 'needs_input' || command) return;
    setProblem('');
    setSession({ ...session, command: {
      kind: 'answer', turnId: active.id,
      body: { key: crypto.randomUUID(), inputRequestId, answer: value },
    } });
  }

  function reconnect() {
    setProblem('');
    if (!command) setChecking(true);
  }

  function newThread() {
    setSession({ entries: [] });
    setProblem('');
    setChecking(false);
  }

  return { entries: session.entries, command, active, isRunning, checking, problem, submit, answer, reconnect, newThread };
}
