import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { MAX_PROMPT_LENGTH } from '../shared/turn.ts';
import type { ImageResult } from '../shared/turn.ts';
import { Clarification } from './Clarification.tsx';
import { useThread } from './thread.ts';
import './style.css';

const suggestions = [
  { title: 'Studio product shot', prompt: 'A studio product photo of a cobalt blue ceramic mug on a warm cream backdrop, with soft directional light and a subtle shadow.' },
  { title: 'Skincare campaign', prompt: 'A clear skincare bottle on pale travertine beside a single eucalyptus stem, with warm morning light and clean editorial styling.' },
  { title: 'Coffee packaging', prompt: 'An editorial product photo of a matte terracotta coffee bag on a dark timber counter, lit by a narrow beam of afternoon sun.' },
];

function App() {
  const thread = useThread();
  const [draft, setDraft] = useState('');
  const [reference, setReference] = useState<ImageResult>();
  const composer = useRef<HTMLTextAreaElement>(null);
  const lastEntry = useRef<HTMLElement>(null);
  const lastId = thread.entries.at(-1)?.id;
  const pending = !!thread.command || thread.isRunning || thread.checking;
  const waiting = thread.active?.state === 'needs_input';
  const canSend = !pending && !waiting && !!draft.trim();
  const isEmpty = thread.entries.length === 0;

  useEffect(() => {
    if (lastId) lastEntry.current?.scrollIntoView({ block: 'start' });
  }, [lastId]);

  function usePrompt(prompt: string, image?: ImageResult) {
    setDraft(prompt);
    setReference(image);
    composer.current?.focus();
  }

  function submit() {
    if (!canSend) return;
    thread.submit(draft.trim(), reference);
    setDraft('');
    setReference(undefined);
  }

  function resetThread() {
    thread.newThread();
    usePrompt('');
  }

  return <div className="workspace">
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand"><span className="brand-mark" aria-hidden="true">✳</span> Stillroom</div>
        <button type="button" className="secondary new-session" disabled={isEmpty || (pending && !thread.problem)}
          onClick={resetThread}><span aria-hidden="true">＋</span> New session</button>
      </div>
    </header>

    <main className={'main ' + (isEmpty ? 'main-empty' : 'main-thread')}>
      {isEmpty ? <section className="welcome" aria-labelledby="page-title">
        <p className="eyebrow">AI image studio</p>
        <h1 id="page-title">Make the shot<br /> <em>you have in mind.</em></h1>
        <p className="intro">Describe a product, a setting, or a mood. Stillroom creates the image and helps you refine it in conversation.</p>
      </section> : <>
        <h1 className="visually-hidden">Creative session</h1>
        <section className="thread" aria-label="Creative conversation">
          {thread.entries.map((entry) => {
            const turn = entry.turn;
            const isCurrent = lastId === entry.id;
            return <article className="turn" key={entry.id} ref={isCurrent ? lastEntry : undefined}>
              <div className="user-message">
                <span className="message-label">You</span>
                {entry.reference && <img src={entry.reference.url} alt="Image to refine" />}
                <p>{entry.prompt}</p>
              </div>
              <div className="agent-message">
                <span className="message-label"><span className="agent-mark" aria-hidden="true">✳</span> Stillroom</span>
                {turn?.text && <p className="agent-copy">{turn.text}</p>}
                {isCurrent && (!turn || thread.isRunning) && !thread.problem && <p className="progress" role="status">
                  <span aria-hidden="true" className="spinner" />
                  {!turn ? 'Sending prompt…' : turn.state === 'queued' ? 'In the queue…' : 'Creating your image…'}
                </p>}
                {turn?.detail && <p className="detail" role={turn.state === 'failed' ? 'status' : undefined}>{turn.detail}</p>}
                {turn?.images.map((image, index) => <figure className="result" key={image.artifactId}>
                  <a href={image.url} target="_blank" rel="noreferrer" aria-label={'Open generated image ' + (index + 1)}>
                    <img src={image.url} alt={'Generated image for: ' + entry.prompt} />
                  </a>
                  <figcaption className="actions">
                    <button type="button" className="secondary" disabled={pending || waiting}
                      onClick={() => usePrompt('', image)}>Refine image</button>
                    <a href={image.url} target="_blank" rel="noreferrer">Open image <span aria-hidden="true">↗</span></a>
                  </figcaption>
                </figure>)}
                {isCurrent && turn?.state === 'failed' && <button type="button" className="secondary"
                  onClick={() => usePrompt(entry.prompt, entry.reference)}>Reuse prompt</button>}
                {isCurrent && waiting && !turn?.retryInputId && turn?.inputs.map((request) => (
                  <Clarification key={request.id} request={request} disabled={pending}
                    onAnswer={(value) => thread.answer(request.id, value)} />
                ))}
                {isCurrent && waiting && !turn?.inputs.length && !thread.problem && !thread.command && (
                  <button type="button" className="secondary" disabled={thread.checking}
                    onClick={thread.reconnect}>Check run</button>
                )}
                {isCurrent && thread.problem && <div className="error-card" role="alert">
                  <p>{thread.problem}</p>
                  <button type="button" className="secondary" onClick={thread.reconnect}>
                    {thread.command ? 'Retry request' : 'Reconnect'}
                  </button>
                </div>}
              </div>
            </article>;
          })}
        </section>
      </>}

      <div className="composer-area">
        <form className="composer" onSubmit={(event) => { event.preventDefault(); submit(); }}>
          {reference && <div className="reference">
            <img src={reference.url} alt="" />
            <span>Refining this image</span>
            <button type="button" aria-label="Remove reference image" onClick={() => setReference(undefined)}>×</button>
          </div>}
          <label className="visually-hidden" htmlFor="prompt">Image prompt</label>
          <textarea id="prompt" ref={composer} rows={3} maxLength={MAX_PROMPT_LENGTH} value={draft}
            placeholder={reference ? 'What would you change?' : isEmpty ? 'Describe the image you want to create…' : 'Describe your next image or a refinement…'}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                submit();
              }
            }} />
          <div className="composer-bottom">
            <span className="composer-hint">{waiting ? 'Answer the agent to continue.' : 'Text to image'}</span>
            <button className="primary" type="submit" disabled={!canSend}>
              {reference ? 'Refine' : 'Generate'} <span aria-hidden="true">↑</span>
            </button>
          </div>
        </form>
        {isEmpty && <section className="suggestions" aria-label="Example prompts">
          <p>Try a prompt</p>
          <div className="suggestion-list">
            {suggestions.map((suggestion) => <button key={suggestion.title} type="button"
              className="secondary" onClick={() => usePrompt(suggestion.prompt)}>
              {suggestion.title} <span aria-hidden="true">↗</span>
            </button>)}
          </div>
        </section>}
      </div>
    </main>
    <footer className="footer">Powered by fal Agent</footer>
  </div>;
}

createRoot(document.getElementById('root')!).render(<App />);
