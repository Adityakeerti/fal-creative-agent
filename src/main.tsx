import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/geist';
import { MAX_PROMPT_LENGTH } from '../shared/turn.ts';
import type { ImageResult } from '../shared/turn.ts';
import { Clarification } from './Clarification.tsx';
import { GenerationCanvas } from './GenerationCanvas.tsx';
import {
  CRAFT_CHIPS,
  type CraftCategory,
  formatRelativeTime,
  hasChipSnippet,
  toggleChipSnippet,
} from './promptCraft.ts';
import { ResultImage } from './ResultImage.tsx';
import { useThread } from './thread.ts';
import './style.css';

const suggestions = [
  {
    id: 'mug',
    title: 'Cobalt ceramic mug',
    meta: 'Rim light · Warm stone',
    prompt: 'A studio product photo of a cobalt blue ceramic mug on a warm cream backdrop, with soft directional light and a subtle shadow.',
  },
  {
    id: 'skincare',
    title: 'Botanical glass serum',
    meta: 'Morning sun · Travertine',
    prompt: 'A clear skincare bottle on pale travertine beside a single eucalyptus stem, with warm morning light and clean editorial styling.',
  },
  {
    id: 'coffee',
    title: 'Matte roast packaging',
    meta: 'Hard beam · Dark timber',
    prompt: 'An editorial product photo of a matte terracotta coffee bag on a dark timber counter, lit by a narrow beam of afternoon sun.',
  },
];

const CRAFT_CATEGORIES: CraftCategory[] = ['Lighting', 'Lens & Film', 'Backdrop'];

function Mark() {
  return <span className="mark" aria-hidden="true"><i /><i /><i /><i /></span>;
}

function App() {
  const thread = useThread();
  const [draft, setDraft] = useState('');
  const [reference, setReference] = useState<ImageResult>();
  const [craftOpen, setCraftOpen] = useState(false);
  const [craftTab, setCraftTab] = useState<CraftCategory>('Lighting');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const composer = useRef<HTMLTextAreaElement>(null);
  const conversation = useRef<HTMLDivElement>(null);
  const followTail = useRef(true);

  const lastId = thread.entries.at(-1)?.id;
  const pending = !!thread.command || thread.isRunning || thread.checking;
  const waiting = thread.active?.state === 'needs_input';
  const canSend = !pending && !waiting && !!draft.trim();
  const isEmpty = thread.entries.length === 0;
  const firstPrompt = thread.entries[0]?.prompt;
  const sessionTitle = firstPrompt && (firstPrompt.length > 42 ? firstPrompt.slice(0, 39) + '…' : firstPrompt);

  const activeCraftCount = CRAFT_CHIPS.filter((chip) => hasChipSnippet(draft, chip.snippet)).length;

  function syncScroll(force = false) {
    requestAnimationFrame(() => {
      const container = conversation.current;
      if (container && (force || followTail.current)) container.scrollTop = container.scrollHeight;
    });
  }

  useEffect(() => {
    syncScroll(true);
  }, [lastId, thread.activeId]);

  useEffect(() => {
    syncScroll();
  }, [thread.active?.state, thread.active?.inputs.length, thread.problem]);

  function usePrompt(prompt: string, image?: ImageResult) {
    setDraft(prompt);
    setReference(image);
    requestAnimationFrame(() => composer.current?.focus());
  }

  function submit() {
    if (!canSend) return;
    followTail.current = true;
    thread.submit(draft.trim(), reference);
    setDraft('');
    setReference(undefined);
    setCraftOpen(false);
  }

  function resetThread() {
    thread.newThread();
    setDrawerOpen(false);
    usePrompt('');
  }

  function switchSession(sessionId: string) {
    thread.selectSession(sessionId);
    setReference(undefined);
    setDraft('');
    setDrawerOpen(false);
  }

  const statusBadge = pending
    ? { tone: 'active', text: thread.active?.state === 'queued' ? 'Queued' : 'Generating' }
    : waiting
      ? { tone: 'warn', text: 'Awaiting input' }
      : thread.problem
        ? { tone: 'error', text: 'Attention needed' }
        : { tone: 'idle', text: 'Studio ready' };

  const newSession = (
    <button
      type="button"
      className="new-session"
      disabled={isEmpty && !reference}
      onClick={resetThread}
    >
      <span aria-hidden="true">+</span> New session
    </button>
  );

  const promptBox = (
    <form
      className={'composer' + (craftOpen ? ' has-craft' : '')}
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      {reference && (
        <div className="reference">
          <img src={reference.url} alt="" />
          <div className="reference-meta">
            <span className="reference-tag">Refining frame</span>
            <span>Changes apply to this image</span>
          </div>
          <button
            type="button"
            className="icon-button"
            aria-label="Remove reference image"
            onClick={() => setReference(undefined)}
          >
            ×
          </button>
        </div>
      )}

      <label className="visually-hidden" htmlFor="prompt">Image prompt</label>
      <textarea
        id="prompt"
        ref={composer}
        rows={isEmpty ? 3 : 2}
        maxLength={MAX_PROMPT_LENGTH}
        value={draft}
        placeholder={
          reference
            ? 'Describe the lighting, prop, or material change…'
            : isEmpty
              ? 'Describe your subject, surface, and light…'
              : 'Describe your next frame or a refinement…'
        }
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            submit();
          }
        }}
      />

      {craftOpen && (
        <div className="craft-panel" aria-label="Prompt craft modifiers">
          <div className="craft-tabs" role="group" aria-label="Modifier categories">
            {CRAFT_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                aria-pressed={craftTab === category}
                className={craftTab === category ? 'craft-tab is-active' : 'craft-tab'}
                onClick={() => setCraftTab(category)}
              >
                {category}
              </button>
            ))}
          </div>
          <div className="craft-chips">
            {CRAFT_CHIPS.filter((chip) => chip.category === craftTab).map((chip) => {
              const active = hasChipSnippet(draft, chip.snippet);
              return (
                <button
                  key={chip.id}
                  type="button"
                  aria-pressed={active}
                  className={active ? 'craft-chip is-selected' : 'craft-chip'}
                  onClick={() => {
                    setDraft((current) => toggleChipSnippet(current, chip.snippet));
                    composer.current?.focus();
                  }}
                >
                  <span className="craft-chip-plus" aria-hidden="true">{active ? '✓' : '+'}</span>
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="composer-bottom">
        <div className="composer-tools">
          {waiting ? (
            <span className="composer-mode is-waiting">Answer prompt above to continue</span>
          ) : (
            <span className="composer-mode">
              <span className="photo-icon" aria-hidden="true" />
              {reference ? 'Image edit' : 'Text to image'}
            </span>
          )}

          <button
            type="button"
            className={'craft-toggle' + (craftOpen || activeCraftCount > 0 ? ' is-lit' : '')}
            aria-expanded={craftOpen}
            onClick={() => setCraftOpen((open) => !open)}
          >
            <span>Craft</span>
            {activeCraftCount > 0 && <span className="craft-count">{activeCraftCount}</span>}
          </button>
        </div>

        <div className="composer-submit">
          {draft.length > 0 && (
            <span className="char-count" aria-hidden="true">
              {draft.length}/{MAX_PROMPT_LENGTH}
            </span>
          )}
          <button className="primary send" type="submit" disabled={!canSend}>
            {reference ? 'Refine' : 'Generate'} <span aria-hidden="true">↑</span>
          </button>
        </div>
      </div>
    </form>
  );

  return (
    <div className="workspace">
      {drawerOpen && (
        <div
          className="rail-backdrop"
          aria-hidden="true"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      <aside className={'rail' + (drawerOpen ? ' is-open' : '')} aria-label="Studio sidebar">
        <div className="rail-head">
          <div className="brand">
            <Mark />
            <div className="brand-copy">
              <span>Stillroom</span>
              <small>Darkroom Studio</small>
            </div>
          </div>
          <button
            type="button"
            className="icon-button rail-close"
            aria-label="Close sidebar"
            onClick={() => setDrawerOpen(false)}
          >
            ×
          </button>
        </div>

        {newSession}

        <div className="rail-history">
          <div className="rail-section-label">
            <span>Sessions</span>
            {thread.history.length > 0 && <span className="rail-count">{thread.history.length}</span>}
          </div>

          {thread.history.length === 0 ? (
            <p className="rail-empty">Your studio sessions appear here as you create.</p>
          ) : (
            <ul className="session-list">
              {thread.history.map((session) => {
                const isSelected = session.id === thread.activeId;
                const leadPrompt = session.entries[0]?.prompt ?? 'Untitled session';
                const lastImage = [...session.entries]
                  .reverse()
                  .flatMap((entry) => entry.turn?.images ?? [])
                  .at(-1);
                const turnCount = session.entries.length;
                const sessionRunning = session.entries.at(-1)?.turn?.state === 'queued'
                  || session.entries.at(-1)?.turn?.state === 'generating';

                return (
                  <li key={session.id} className={'session-item' + (isSelected ? ' is-active' : '')}>
                    <button
                      type="button"
                      className="session-link"
                      title={leadPrompt}
                      onClick={() => switchSession(session.id)}
                    >
                      <span className="session-thumb" aria-hidden="true">
                        {lastImage ? (
                          <img src={lastImage.url} alt="" />
                        ) : (
                          <span className={sessionRunning ? 'thumb-pulse' : 'thumb-aperture'} />
                        )}
                      </span>
                      <span className="session-meta">
                        <span className="session-name">{leadPrompt}</span>
                        <span className="session-sub">
                          {turnCount} {turnCount === 1 ? 'frame' : 'frames'} · {formatRelativeTime(session.updatedAt)}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      className="session-delete"
                      aria-label={`Delete session ${leadPrompt.slice(0, 24)}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        thread.deleteSession(session.id);
                      }}
                    >
                      ×
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="rail-footer">
          <div className="rail-spec">
            <span className="spec-dot" aria-hidden="true" />
            <div>
              <strong>Flux Schnell &amp; Nano Banana</strong>
              <span>Enter to generate · Shift+Enter newline</span>
            </div>
          </div>
        </div>
      </aside>

      <div className="studio">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-button mobile-menu"
              aria-label="Open sessions"
              onClick={() => setDrawerOpen(true)}
            >
              <span className="hamburger" aria-hidden="true"><i /><i /></span>
            </button>
            <div className="mobile-brand brand"><Mark /> Stillroom</div>
            <div className="desktop-title">
              {sessionTitle ?? 'New darkroom session'}
            </div>
          </div>

          <div className="topbar-right">
            <span className={'status-pill tone-' + statusBadge.tone}>
              <span className="status-led" aria-hidden="true" />
              {statusBadge.text}
            </span>
            <div className="mobile-action">{newSession}</div>
          </div>
        </header>

        <main className={isEmpty ? 'main main-empty' : 'main main-thread'}>
          {isEmpty ? (
            <section className="welcome layout" aria-labelledby="page-title">
              <div className="welcome-glow" aria-hidden="true" />
              <div className="welcome-copy">
                <h1 id="page-title">Direct your next still.</h1>
                <p>Describe subject, surface, and light. Refine any frame inside the same studio thread.</p>
              </div>

              {promptBox}

              <section className="suggestions" aria-labelledby="examples-title">
                <div className="suggestions-head">
                  <h2 id="examples-title">Try a study</h2>
                  <span className="suggestions-hint">Click to load into composer</span>
                </div>
                <div className="suggestion-list">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion.id}
                      type="button"
                      className="suggestion"
                      onClick={() => usePrompt(suggestion.prompt)}
                    >
                      <span className={'sample sample-' + suggestion.id} aria-hidden="true">
                        <span className="sample-reticle" />
                      </span>
                      <span className="suggestion-body">
                        <span className="suggestion-title">
                          {suggestion.title}
                          <span aria-hidden="true">↗</span>
                        </span>
                        <span className="suggestion-meta">{suggestion.meta}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            </section>
          ) : (
            <>
              <h1 className="visually-hidden">Creative session</h1>
              <div
                className="conversation"
                ref={conversation}
                onScroll={(event) => {
                  const element = event.currentTarget;
                  followTail.current = element.scrollHeight - element.clientHeight - element.scrollTop < 110;
                }}
              >
                <section className="thread layout" aria-label="Creative conversation">
                  {thread.entries.map((entry) => {
                    const turn = entry.turn;
                    const isCurrent = lastId === entry.id;
                    const showProgress = isCurrent && (!turn || thread.isRunning)
                      && !thread.problem && !turn?.images.length;
                    const label = !turn
                      ? 'Sending prompt…'
                      : turn.state === 'queued'
                        ? 'Queued in studio…'
                        : 'Synthesizing frame…';

                    return (
                      <article className="turn" key={entry.id}>
                        <div className="user-message">
                          {entry.reference && (
                            <div className="user-ref">
                              <img src={entry.reference.url} alt="Image to refine" />
                              <span>Refining frame</span>
                            </div>
                          )}
                          <p>{entry.prompt}</p>
                        </div>

                        <div className="agent-message">
                          <div className="agent-label">
                            <Mark />
                            <span>Stillroom</span>
                            {entry.createdAt && (
                              <span className="agent-time">{formatRelativeTime(entry.createdAt)}</span>
                            )}
                          </div>
                          <div className="agent-content">
                            {showProgress && <GenerationCanvas label={label} />}

                            {turn?.images.map((image) => (
                              <ResultImage
                                key={image.artifactId + image.url}
                                image={image}
                                reference={entry.reference}
                                prompt={entry.prompt}
                                disabled={pending || waiting}
                                onRefine={() => usePrompt('', image)}
                                onLoadChanged={syncScroll}
                              />
                            ))}

                            {turn?.state === 'failed' && (
                              <div className="notice" role="status">
                                <h3>
                                  {turn.detail === 'Generation was cancelled.'
                                    ? 'Generation cancelled'
                                    : 'No image generated'}
                                </h3>
                                <p>{turn.detail ?? 'Try the prompt again or edit it.'}</p>
                                {isCurrent && (
                                  <button
                                    type="button"
                                    className="quiet-button"
                                    onClick={() => usePrompt(entry.prompt, entry.reference)}
                                  >
                                    Edit prompt
                                  </button>
                                )}
                              </div>
                            )}

                            {isCurrent && waiting && !turn?.retryInputId && turn?.inputs.map((request) => (
                              <Clarification
                                key={request.id}
                                request={request}
                                disabled={pending}
                                onAnswer={(value) => thread.answer(request.id, value)}
                              />
                            ))}

                            {isCurrent && waiting && !turn?.inputs.length && !thread.problem && !thread.command && (
                              <div className="notice" role="status">
                                <p>{turn?.detail ?? 'The agent paused. Check the run for an update.'}</p>
                                <button
                                  type="button"
                                  className="quiet-button"
                                  disabled={thread.checking}
                                  onClick={thread.reconnect}
                                >
                                  Check run
                                </button>
                              </div>
                            )}

                            {isCurrent && thread.problem && (
                              <div className="notice notice-alert" role="alert">
                                <p>{thread.problem}</p>
                                <button type="button" className="quiet-button" onClick={thread.reconnect}>
                                  {thread.command ? 'Retry request' : 'Reconnect'}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </section>
              </div>
              <div className="dock">
                <div className="layout">{promptBox}</div>
              </div>
            </>
          )}
        </main>
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
