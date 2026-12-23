import type { WorkflowTemplate } from '../../../../shared/types.ts';
import data from './canvas-templates.json' with { type: 'json' };

/**
 * Vietnamese overlay for the online canvas template catalog. Name and description are
 * keyed by template id; short labels are keyed by the English catalog text, which the
 * server sends when the catalog has no Vietnamese. Anything missing stays English.
 * Prompts are never touched, because changing them changes generation results.
 */
const TEMPLATES: Record<string, { name: string; description: string } | undefined> = data.templates;

function lookup(table: Record<string, string>, value: string): string {
  return Object.hasOwn(table, value) ? table[value]! : value;
}

export function localizeCanvasTemplateForVi(template: WorkflowTemplate): WorkflowTemplate {
  // Only the online catalog is translated; templates the user saved are left alone.
  if (template.source !== 'prism') return template;
  const text = Object.hasOwn(TEMPLATES, template.id) ? TEMPLATES[template.id] : undefined;
  const name = text?.name ?? template.name;
  const description = text?.description ?? template.description;
  const badge = template.badge ? lookup(data.badges, template.badge) : template.badge;
  const posterTag = template.posterTag ? lookup(data.posterTags, template.posterTag) : template.posterTag;
  return {
    ...template,
    name,
    description,
    badge,
    posterTag,
    tags: template.tags.map((tag) => lookup(data.tags, tag)),
    ...(template.episodesLabel ? { episodesLabel: lookup(data.episodes, template.episodesLabel) } : {}),
    nodes: template.nodes.map((node) =>
      node.data?.label ? { ...node, data: { ...node.data, label: lookup(data.nodeLabels, node.data.label) } } : node,
    ),
    i18n: {
      ...template.i18n,
      'vi-VN': { name, description, ...(badge ? { badge } : {}), ...(posterTag ? { posterTag } : {}) },
    },
  };
}
