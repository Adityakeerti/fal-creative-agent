import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/geist';
import { MAX_PROMPT_LENGTH } from '../shared/turn.ts';
import type { ImageResult } from '../shared/turn.ts';
import { Clarification } from './Clarification.tsx';
import { GenerationCanvas } from './GenerationCanvas.tsx';
import { ResultImage } from './ResultImage.tsx';
import { useThread } from './thread.ts';
import './style.css';

const suggestions = [
  { id: 'mug', title: 'Studio product shot', prompt: 'A studio product photo of a cobalt blue ceramic mug on a warm cream backdrop, with soft directional light and a subtle shadow.' },
  { id: 'skincare', title: 'Skincare campaign', prompt: 'A clear skincare bottle on pale travertine beside a single eucalyptus stem, with warm morning light and clean editorial styling.' },
  { id: 'coffee', title: 'Coffee packaging', prompt: 'An editorial product photo of a matte terracotta coffee bag on a dark timber counter, lit by a narrow beam of afternoon sun.' },
];

function Mark() {
  return <span className="mark" aria-hidden="true"><i /><i /><i /><i /></span>;
}

function App() {
  const thread = useThread();
  const [draft, setDraft] = useState('');
  const [reference, setReference] = useState<ImageResult>();
  const composer = useRef<HTMLTextAreaElement>(null);
  const conversation = useRef<HTMLDivElement>(null);
  const followTail = useRef(true);
  const lastId = thread.entries.at(-1)?.id;
  const pending = !!thread.command || thread.isRunning || thread.checking;
  const waiting = thread.active?.state === 'needs_input';
  const canSend = !pending && !waiting && !!draft.trim();
  const isEmpty = thread.entries.length === 0;
  const firstPrompt = thread.entries[0]?.prompt;
  const sessionTitle = firstPrompt && (firstPrompt.length > 38 ? firstPrompt.slice(0, 35) + '…' : firstPrompt);

  function syncScroll(force = false) {
    requestAnimationFrame(() => {
      const container = conversation.current;
      if (container && (force || followTail.current)) container.scrollTop = container.scrollHeight;
    });
  }

  useEffect(() => {
    syncScroll(true);
  }, [lastId]);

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
  }

  function resetThread() {
    thread.newThread();
    usePrompt('');
  }

  const newSession = <button type="button" className="new-session"
    disabled={isEmpty || (pending && !thread.problem)} onClick={resetThread}>
    <span aria-hidden="true">+</span> New session
  </button>;

  const promptBox = <form className="composer" onSubmit={(event) => { event.preventDefault(); submit(); }}>
    {reference && <div className="reference">
      <img src={reference.url} alt="" />
      <span>Refining this image</span>
      <button type="button" className="icon-button" aria-label="Remove reference image"
        onClick={() => setReference(undefined)}>×</button>
    </div>}
    <label className="visually-hidden" htmlFor="prompt">Image prompt</label>
    <textarea id="prompt" ref={composer} rows={2} maxLength={MAX_PROMPT_LENGTH} value={draft}
      placeholder={reference ? 'Describe what you want to change…'
        : isEmpty ? 'Describe the image you want to create…' : 'Describe your next image or a refinement…'}
      onChange={(event) => setDraft(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
          event.preventDefault();
          submit();
        }
      }} />
    <div className="composer-bottom">
      {waiting ? <span className="composer-mode">Answer above to continue</span>
        : <span className="composer-mode"><span className="photo-icon" aria-hidden="true" />
          {reference ? 'Image edit' : 'Text to image'}
        </span>}
      <button className="primary send" type="submit" disabled={!canSend}>
        {reference ? 'Refine' : 'Generate'} <span aria-hidden="true">↑</span>
      </button>
    </div>
  </form>;

  return <div className="workspace">
    <aside className="rail" aria-label="Studio sidebar">
      <div className="brand"><Mark /> Stillroom</div>
      {newSession}
      {sessionTitle && <div className="rail-session">
        <p>Current session</p>
        <button type="button" className="session-link" title={firstPrompt}
          onClick={() => conversation.current?.scrollTo({ top: 0, behavior: 'instant' })}>
          <span className="photo-icon" aria-hidden="true" />
          <span>{sessionTitle}</span>
        </button>
      </div>}
    </aside>

    <div className="studio">
      <header className="topbar">
        <div className="mobile-brand brand"><Mark /> Stillroom</div>
        <div className="desktop-title">Image studio</div>
        <div className="mobile-action">{newSession}</div>
      </header>

      <main className={isEmpty ? 'main main-empty' : 'main main-thread'}>
        {isEmpty ? <section className="welcome layout" aria-labelledby="page-title">
          <div className="welcome-copy">
            <h1 id="page-title">What do you want to make?</h1>
            <p>Start with a description. Refine the image in the same conversation.</p>
          </div>
          {promptBox}
          <section className="suggestions" aria-labelledby="examples-title">
            <h2 id="examples-title">Try a prompt</h2>
            <div className="suggestion-list">
              {suggestions.map((suggestion) => <button key={suggestion.id} type="button"
                className="suggestion" onClick={() => usePrompt(suggestion.prompt)}>
                <span className={'sample sample-' + suggestion.id} aria-hidden="true" />
                <span className="suggestion-title">{suggestion.title}<span aria-hidden="true">↗</span></span>
              </button>)}
            </div>
          </section>
        </section> : <>
          <h1 className="visually-hidden">Creative session</h1>
          <div className="conversation" ref={conversation} onScroll={(event) => {
            const element = event.currentTarget;
            followTail.current = element.scrollHeight - element.clientHeight - element.scrollTop < 110;
          }}>
            <section className="thread layout" aria-label="Creative conversation">
              {thread.entries.map((entry) => {
                const turn = entry.turn;
                const isCurrent = lastId === entry.id;
                const showProgress = isCurrent && (!turn || thread.isRunning)
                  && !thread.problem && !turn?.images.length;
                const label = !turn ? 'Sending prompt…' : turn.state === 'queued' ? 'Queued…' : 'Creating your image…';

                return <article className="turn" key={entry.id}>
                  <div className="user-message">
                    {entry.reference && <img src={entry.reference.url} alt="Image to refine" />}
                    <p>{entry.prompt}</p>
                  </div>
                  <div className="agent-message">
                    <div className="agent-label"><Mark /><span>Stillroom</span></div>
                    <div className="agent-content">
                      {showProgress && <GenerationCanvas label={label} />}
                      {turn?.images.map((image) => <ResultImage key={image.artifactId + image.url}
                        image={image} prompt={entry.prompt} disabled={pending || waiting}
                        onRefine={() => usePrompt('', image)} onLoadChanged={syncScroll} />)}
                      {turn?.state === 'failed' && <div className="notice" role="status">
                        <h3>{turn.detail === 'Generation was cancelled.' ? 'Generation cancelled' : 'No image generated'}</h3>
                        <p>{turn.detail ?? 'Try the prompt again or edit it.'}</p>
                        {isCurrent && <button type="button" className="quiet-button"
                          onClick={() => usePrompt(entry.prompt, entry.reference)}>Edit prompt</button>}
                      </div>}
                      {isCurrent && waiting && !turn?.retryInputId && turn?.inputs.map((request) => (
                        <Clarification key={request.id} request={request} disabled={pending}
                          onAnswer={(value) => thread.answer(request.id, value)} />
                      ))}
                      {isCurrent && waiting && !turn?.inputs.length && !thread.problem && !thread.command && (
                        <div className="notice" role="status">
                          <p>{turn?.detail ?? 'The agent paused. Check the run for an update.'}</p>
                          <button type="button" className="quiet-button" disabled={thread.checking}
                            onClick={thread.reconnect}>Check run</button>
                        </div>
                      )}
                      {isCurrent && thread.problem && <div className="notice" role="alert">
                        <p>{thread.problem}</p>
                        <button type="button" className="quiet-button" onClick={thread.reconnect}>
                          {thread.command ? 'Retry request' : 'Reconnect'}
                        </button>
                      </div>}
                    </div>
                  </div>
                </article>;
              })}
            </section>
          </div>
          <div className="dock"><div className="layout">{promptBox}</div></div>
        </>}
      </main>
    </div>
  </div>;
}

createRoot(document.getElementById('root')!).render(<App />);
