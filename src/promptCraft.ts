export type CraftCategory = 'Lighting' | 'Lens & Film' | 'Backdrop';

export type CraftChip = {
  id: string;
  category: CraftCategory;
  label: string;
  snippet: string;
};

export const CRAFT_CHIPS: CraftChip[] = [
  { id: 'golden-rim', category: 'Lighting', label: 'Golden rim light', snippet: 'warm golden-hour rim lighting' },
  { id: 'softbox', category: 'Lighting', label: 'Softbox studio', snippet: 'diffused softbox studio lighting' },
  { id: 'chiaroscuro', category: 'Lighting', label: 'Chiaroscuro', snippet: 'dramatic directional chiaroscuro shadows' },
  { id: 'overcast', category: 'Lighting', label: 'Window daylight', snippet: 'soft overcast north-window daylight' },
  { id: '85mm', category: 'Lens & Film', label: '85mm f/1.4', snippet: 'shot on 85mm f/1.4 lens with shallow depth of field' },
  { id: 'macro', category: 'Lens & Film', label: 'Macro 100mm', snippet: '100mm macro detail shot with crisp surface texture' },
  { id: 'medium-format', category: 'Lens & Film', label: 'Medium format', snippet: 'medium-format editorial photography' },
  { id: 'film-grain', category: 'Lens & Film', label: '35mm analog', snippet: 'subtle 35mm analog film grain and warm highlights' },
  { id: 'travertine', category: 'Backdrop', label: 'Raw travertine', snippet: 'on a raw pale travertine stone surface' },
  { id: 'obsidian', category: 'Backdrop', label: 'Matte slate', snippet: 'on a matte dark slate surface' },
  { id: 'linen', category: 'Backdrop', label: 'Warm linen', snippet: 'on textured unbleached warm linen' },
  { id: 'walnut', category: 'Backdrop', label: 'Dark walnut', snippet: 'on a dark oiled walnut counter' },
];

export function hasChipSnippet(prompt: string, snippet: string): boolean {
  return prompt.toLowerCase().includes(snippet.toLowerCase());
}

export function toggleChipSnippet(prompt: string, snippet: string): string {
  const lower = prompt.toLowerCase();
  const target = snippet.toLowerCase();
  const idx = lower.indexOf(target);

  if (idx !== -1) {
    const before = prompt.slice(0, idx).replace(/[,\s]+$/, '');
    const after = prompt.slice(idx + snippet.length).replace(/^[,\s]+/, '');
    if (!before) return after;
    if (!after) return before;
    return `${before}, ${after}`;
  }

  const trimmed = prompt.trim();
  if (!trimmed) return snippet.charAt(0).toUpperCase() + snippet.slice(1);
  const endsWithPunct = /[.!?,;:]$/.test(trimmed);
  if (trimmed.endsWith(',')) return `${trimmed} ${snippet}`;
  if (endsWithPunct) return `${trimmed.slice(0, -1)}, ${snippet}${trimmed.slice(-1)}`;
  return `${trimmed}, ${snippet}`;
}

export function formatRelativeTime(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}
