export type ResolvedTemplateMode = 'canvas' | 'reference' | 'agent-remix';

export interface TemplateModeInput {
  hasBundle?: boolean;
  buildGraph?: unknown;
  nodes?: readonly unknown[];
  isOfficial?: boolean;
  workflowMode?: 'canvas' | 'agent-remix';
  nodeCount: number;
}

export function resolveTemplateMode(item: TemplateModeInput): ResolvedTemplateMode {
  if (
    item.workflowMode === 'agent-remix' &&
    !item.hasBundle &&
    !item.buildGraph &&
    !(item.nodes?.length)
  ) {
    return 'agent-remix';
  }
  if (
    item.hasBundle ||
    Boolean(item.buildGraph) ||
    (item.nodes?.length ?? 0) > 0 ||
    item.isOfficial
  ) {
    return 'canvas';
  }
  if (item.workflowMode === 'agent-remix') {
    return 'agent-remix';
  }
  if (item.workflowMode === 'canvas' || item.nodeCount > 0) {
    return 'reference';
  }
  return 'agent-remix';
}

export function shouldShowWorkflowNodes(previewNodeCount: number): boolean {
  return previewNodeCount > 0;
}

export function filterVisibleCategories<T extends { id: string }>(
  categories: readonly T[],
  items: readonly { category: string }[],
  activeCategory: string,
): T[] {
  const populated = new Set<string>();
  for (const item of items) {
    if (item.category) populated.add(item.category);
  }
  return categories.filter(
    (cat) => cat.id === 'recommended' || cat.id === activeCategory || populated.has(cat.id),
  );
}

export function normalizeCreationPrompt(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

const KNOWN_MODEL_LABELS: Record<string, string> = {
  'nano-banana-3': 'Nano Banana 3',
  'nano-banana-2': 'Nano Banana 2',
  'nano-banana-pro': 'Nano Banana Pro',
  'gpt-image-2.5-flare': 'GPT Image 2.5',
  'gpt-image-1.5': 'GPT Image 1.5',
  'h3-developer': 'MiniMax H3',
  h3: 'MiniMax H3',
  'magi-2': 'MAGI-2',
  'happywan-2.2': 'HappyWan',
  happywan: 'HappyWan',
  'gemini-2.5-flash-tts': 'Gemini TTS',
  'gemini-2.5-flash': 'Gemini 2.5 Flash',
  'deepseek-v3': 'DeepSeek V3',
  'deepseek-chat': 'DeepSeek',
  'seedance-2.0': 'Seedance 2.0',
  'kling-2.1': 'Kling 2.1',
  'veo-3': 'Veo 3',
};

export function formatModelLabel(raw: string): string {
  const cleaned = raw.trim();
  if (!cleaned) return '';
  if (!cleaned.includes('/')) return cleaned;
  const parts = cleaned.split('/').filter(Boolean);
  if (parts.length === 0) return '';
  const slug = (parts.length >= 2 ? parts[1] : parts[0]).toLowerCase();
  if (KNOWN_MODEL_LABELS[slug]) return KNOWN_MODEL_LABELS[slug];
  return slug
    .split(/[-_]+/)
    .filter(Boolean)
    .map((word) => (word.length <= 2 ? word.toUpperCase() : word[0].toUpperCase() + word.slice(1)))
    .join(' ');
}

const SINGLE_EPISODE = /^(单集|第[一1][集话章])$/;
// Serial markers in Chinese, English and Vietnamese catalog labels. A lone "Episode 4" or "Tập 4" is not serial.
const SERIAL_EPISODES = /连载|合集|全集|季|\d+\s*[-–~]\s*\d+\s*[集话章]|共\s*\d+\s*[集话章]|EP0?1\s*[-–/]|series|serial|omnibus|collection|seasons?\b|complete|episodes?\s*\d+\s*[-–~]|\d+\s*episodes|trọn bộ|loạt tập|toàn tập|mùa|tập\s*\d+\s*[-–~]/iu;

/** Whether a template's episode label describes a serial, so the modal links to the full series. */
export function isMultiEpisodeLabel(label: string | undefined): boolean {
  const value = label?.trim();
  return Boolean(value && !SINGLE_EPISODE.test(value) && SERIAL_EPISODES.test(value));
}
