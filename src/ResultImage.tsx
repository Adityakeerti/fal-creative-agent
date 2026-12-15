import { useEffect, useState } from 'react';
import type { ImageResult } from '../shared/turn.ts';
import { GenerationCanvas } from './GenerationCanvas.tsx';
import { downloadImage, ImageInspector } from './ImageInspector.tsx';

type Props = {
  image: ImageResult;
  reference?: ImageResult;
  prompt: string;
  disabled: boolean;
  onRefine: () => void;
  onLoadChanged: () => void;
};

export function ResultImage({ image, reference, prompt, disabled, onRefine, onLoadChanged }: Props) {
  const [loaded, setLoaded] = useState(false);
  const [revealing, setRevealing] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const description = prompt.length > 160 ? prompt.slice(0, 157) + '…' : prompt;
  const alt = 'Generated image for: ' + description;

  useEffect(() => {
    if (!revealing) return;
    const timer = window.setTimeout(() => setRevealing(false), 1100);
    return () => window.clearTimeout(timer);
  }, [revealing]);

  function handleCopyPrompt() {
    navigator.clipboard?.writeText(prompt).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  }

  return (
    <>
      <figure className="result">
        {!loaded && !failed && <GenerationCanvas label="Resolving final print…" />}
        {failed ? (
          <div className="notice" role="status">
            <h3>The image couldn’t load.</h3>
            <p>Check your connection and try loading it again.</p>
            <button
              className="quiet-button"
              type="button"
              onClick={() => {
                setFailed(false);
                setAttempt(attempt + 1);
              }}
            >
              Reload image
            </button>
          </div>
        ) : (
          <button
            className={'image-open' + (loaded ? ' is-loaded' : '') + (revealing ? ' is-revealing' : '')}
            type="button"
            tabIndex={loaded ? 0 : -1}
            disabled={!loaded}
            aria-label="Inspect image full size"
            onClick={() => setInspectorOpen(true)}
          >
            <img
              key={attempt}
              src={image.url}
              alt={alt}
              decoding="async"
              onLoad={() => {
                setLoaded(true);
                setRevealing(true);
                onLoadChanged();
              }}
              onError={() => {
                setLoaded(false);
                setFailed(true);
                onLoadChanged();
              }}
            />
            {revealing && <GenerationCanvas label="" compact />}
            <span className="image-expand" aria-hidden="true">↗</span>
          </button>
        )}

        {loaded && (
          <figcaption className="result-actions">
            <button className="quiet-button action-refine" type="button" disabled={disabled} onClick={onRefine}>
              <span aria-hidden="true">✎</span> Refine image
            </button>
            <button className="quiet-button" type="button" onClick={() => setInspectorOpen(true)}>
              {reference ? 'Before / After' : 'Inspect'}
            </button>
            <button className="quiet-button" type="button" onClick={handleCopyPrompt}>
              {copied ? 'Copied ✓' : 'Copy prompt'}
            </button>
            <button
              className="quiet-button"
              type="button"
              onClick={() => downloadImage(image.url, `stillroom-${image.artifactId.slice(0, 8)}.png`)}
            >
              Download
            </button>
          </figcaption>
        )}
      </figure>

      <ImageInspector
        open={inspectorOpen}
        image={image}
        reference={reference}
        prompt={prompt}
        disabled={disabled}
        onClose={() => setInspectorOpen(false)}
        onRefine={onRefine}
      />
    </>
  );
}
