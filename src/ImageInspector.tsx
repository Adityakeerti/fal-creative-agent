import { useEffect, useRef, useState } from 'react';
import type { ImageResult } from '../shared/turn.ts';

type Props = {
  open: boolean;
  image: ImageResult;
  reference?: ImageResult;
  prompt: string;
  disabled: boolean;
  onClose: () => void;
  onRefine: () => void;
};

type ZoomLevel = 'fit' | '100' | '175';

export async function downloadImage(url: string, filename = 'stillroom-image.png') {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Download blocked');
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
  } catch {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

export function ImageInspector({ open, image, reference, prompt, disabled, onClose, onRefine }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [zoom, setZoom] = useState<ZoomLevel>('fit');
  const [mode, setMode] = useState<'result' | 'compare'>('result');
  const [split, setSplit] = useState(50);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) {
      setZoom('fit');
      setMode(reference ? 'compare' : 'result');
      setSplit(50);
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open, reference]);

  function copyPrompt() {
    navigator.clipboard?.writeText(prompt).then(() => {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  }

  return (
    <dialog
      ref={dialog}
      className="inspector-dialog"
      aria-label="Image inspector"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {open && (
        <div className="inspector-shell">
          <header className="inspector-bar">
            <div className="inspector-heading">
              <span className="inspector-badge">Darkroom Inspector</span>
              {reference && (
                <div className="segmented" role="group" aria-label="Inspection view">
                  <button
                    type="button"
                    aria-pressed={mode === 'result'}
                    className={mode === 'result' ? 'is-active' : ''}
                    onClick={() => setMode('result')}
                  >
                    Result
                  </button>
                  <button
                    type="button"
                    aria-pressed={mode === 'compare'}
                    className={mode === 'compare' ? 'is-active' : ''}
                    onClick={() => { setMode('compare'); setZoom('fit'); }}
                  >
                    Before / After
                  </button>
                </div>
              )}
            </div>

            <div className="inspector-controls">
              {mode === 'result' && (
                <div className="segmented" role="group" aria-label="Zoom level">
                  {(['fit', '100', '175'] as const).map((level) => (
                    <button
                      key={level}
                      type="button"
                      className={zoom === level ? 'is-active' : ''}
                      onClick={() => setZoom(level)}
                    >
                      {level === 'fit' ? 'Fit' : `${level}%`}
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                className="quiet-button"
                onClick={() => downloadImage(image.url, `stillroom-${image.artifactId.slice(0, 8)}.png`)}
              >
                Download
              </button>
              <button
                type="button"
                className="primary"
                disabled={disabled}
                onClick={() => {
                  onClose();
                  onRefine();
                }}
              >
                Refine image
              </button>
              <button
                type="button"
                className="icon-button inspector-close"
                aria-label="Close inspector"
                onClick={onClose}
              >
                ×
              </button>
            </div>
          </header>

          <div className={'inspector-stage' + (zoom !== 'fit' && mode === 'result' ? ' is-zoomed' : '')}>
            {mode === 'compare' && reference ? (
              <div className="compare-frame">
                <img className="compare-after" src={image.url} alt="Refined result" />
                <div className="compare-before-clip" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
                  <img src={reference.url} alt="Original reference" />
                </div>
                <div className="compare-divider" style={{ left: `${split}%` }} aria-hidden="true">
                  <span className="compare-handle">↔</span>
                </div>
                <span className="compare-tag compare-tag-left">Before</span>
                <span className="compare-tag compare-tag-right">After</span>
                <input
                  className="compare-slider"
                  type="range"
                  min={0}
                  max={100}
                  value={split}
                  aria-label="Compare before and after images"
                  onChange={(event) => setSplit(Number(event.currentTarget.value))}
                />
              </div>
            ) : (
              <figure className={'inspector-figure zoom-' + zoom}>
                <img
                  src={image.url}
                  alt={prompt}
                  onClick={() => setZoom((current) => (current === 'fit' ? '100' : 'fit'))}
                />
              </figure>
            )}
          </div>

          <footer className="inspector-footer">
            <p className="inspector-prompt" title={prompt}>{prompt}</p>
            <div className="inspector-footer-actions">
              <button type="button" className="quiet-button" onClick={copyPrompt}>
                {copied ? 'Copied ✓' : 'Copy prompt'}
              </button>
              <a className="quiet-button" href={image.url} target="_blank" rel="noreferrer">
                Open original ↗
              </a>
            </div>
          </footer>
        </div>
      )}
    </dialog>
  );
}
