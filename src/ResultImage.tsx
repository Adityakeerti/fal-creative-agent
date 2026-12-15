import { useRef, useState } from 'react';
import type { ImageResult } from '../shared/turn.ts';
import { GenerationCanvas } from './GenerationCanvas.tsx';

type Props = {
  image: ImageResult;
  prompt: string;
  disabled: boolean;
  onRefine: () => void;
  onLoadChanged: () => void;
};

export function ResultImage({ image, prompt, disabled, onRefine, onLoadChanged }: Props) {
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const description = prompt.length > 160 ? prompt.slice(0, 157) + '…' : prompt;
  const alt = 'Generated image for: ' + description;

  return <>
    <figure className="result">
      {!loaded && !failed && <GenerationCanvas label="Loading your image…" />}
      {failed ? <div className="notice" role="status">
        <h3>The image couldn’t load.</h3>
        <p>Check your connection and try loading it again.</p>
        <button className="quiet-button" type="button" onClick={() => {
          setFailed(false);
          setAttempt(attempt + 1);
        }}>Reload image</button>
      </div> : <button className={'image-open' + (loaded ? ' is-loaded' : '')} type="button"
        tabIndex={loaded ? 0 : -1} disabled={!loaded} aria-label="View image full size"
        onClick={() => dialog.current?.showModal()}>
        <img key={attempt} src={image.url} alt={alt} decoding="async" onLoad={() => {
          setLoaded(true);
          onLoadChanged();
        }} onError={() => {
          setLoaded(false);
          setFailed(true);
          onLoadChanged();
        }} />
        <span className="image-expand" aria-hidden="true">↗</span>
      </button>}
      {loaded && <figcaption className="result-actions">
        <button className="quiet-button" type="button" disabled={disabled} onClick={onRefine}>
          <span aria-hidden="true">✎</span> Refine image
        </button>
        <a className="quiet-button" href={image.url} target="_blank" rel="noreferrer">
          Open original <span aria-hidden="true">↗</span>
        </a>
      </figcaption>}
    </figure>
    <dialog className="image-dialog" ref={dialog} aria-label="Full-size generated image"
      onClick={(event) => { if (event.target === event.currentTarget) dialog.current?.close(); }}>
      {loaded && <figure>
        <img src={image.url} alt={alt} />
        <button className="icon-button dialog-close" type="button" aria-label="Close image"
          onClick={() => dialog.current?.close()}>×</button>
      </figure>}
    </dialog>
  </>;
}
