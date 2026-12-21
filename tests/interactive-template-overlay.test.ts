import assert from 'node:assert/strict';
import test from 'node:test';
import templates from '../shared/interactive-templates.json' with { type: 'json' };
import overlays from '../shared/interactive-template-overlays.json' with { type: 'json' };
import { createStoryFromTemplate } from '../shared/interactive-templates.ts';

const HAN = /\p{Script=Han}/u;
const IDS = templates.map(template => template.meta.id);

function hanLeaves(node: unknown, path: string, found: string[] = []): string[] {
  if (typeof node === 'string') { if (HAN.test(node)) found.push(path); }
  else if (Array.isArray(node)) node.forEach((item, index) => hanLeaves(item, `${path}[${(item as { id?: string })?.id ?? index}]`, found));
  else if (node && typeof node === 'object') for (const [key, value] of Object.entries(node)) hanLeaves(value, path ? `${path}.${key}` : key, found);
  return found;
}

const TEXT_KEYS = new Set(['title', 'description', 'dialogue', 'summary', 'visualPrompt', 'label', 'name', 'role', 'lockedHint', 'promptText', 'text', 'prompt', 'hint', 'subtitle', 'personality', 'appearance', 'hudLabel']);

function structure(story: object): string {
  // Ids, targets, effects and conditions: everything except display text.
  return JSON.stringify(story, (key, value) => (typeof value === 'string' && TEXT_KEYS.has(key) ? '' : value));
}

test('the vi-VN overlay covers every Han string of the bundled templates', () => {
  const table = overlays['vi-VN'] as Record<string, Record<string, string>>;
  assert.deepEqual(Object.keys(table).sort(), [...IDS].sort());
  for (const template of templates) {
    const id = template.meta.id;
    const { meta, ...script } = template;
    const needed = [...hanLeaves(script, ''), ...['title', 'description'].map(key => `meta.${key}`)].map(path => path.replace(/^\./, ''));
    const missing = needed.filter(path => !(path in table[id]!));
    assert.deepEqual(missing, [], `${id} has Han strings without a Vietnamese overlay`);
    assert.equal(typeof meta.title, 'string');
    for (const [path, text] of Object.entries(table[id]!)) assert.ok(!HAN.test(text) && text.trim(), `${id} ${path} must be Vietnamese text`);
  }
});

test('a vi-VN story from a bundled template has no Han text and keeps every id, link and condition', () => {
  for (const id of IDS) {
    const base = createStoryFromTemplate(id, { projectId: 'proj-a', storyId: 'story-a', locale: 'zh-CN' });
    const vi = createStoryFromTemplate(id, { projectId: 'proj-a', storyId: 'story-a', locale: 'vi-VN' });
    const left = hanLeaves({ nodes: vi.nodes, variables: vi.variables, cast: vi.cast, title: vi.title, description: vi.description }, '');
    assert.deepEqual(left, [], `${id} still has Han text after the overlay`);
    assert.ok(hanLeaves({ nodes: base.nodes }, '').length > 0, 'zh-CN keeps the source language');
    assert.equal(structure({ nodes: vi.nodes, variables: vi.variables, startNodeId: vi.startNodeId }), structure({ nodes: base.nodes, variables: base.variables, startNodeId: base.startNodeId }));
    assert.deepEqual(vi.nodes.map(node => node.id), base.nodes.map(node => node.id));
    assert.deepEqual(vi.variables.map(variable => variable.id), base.variables.map(variable => variable.id));
  }
});

test('other locales and a missing locale keep the original template text', () => {
  const base = createStoryFromTemplate('fork-road', { projectId: 'proj-a', storyId: 'story-a', locale: 'zh-CN' });
  for (const locale of [undefined, 'en-US']) {
    const story = createStoryFromTemplate('fork-road', { projectId: 'proj-a', storyId: 'story-a', locale });
    assert.deepEqual(story.nodes.map(node => node.title), base.nodes.map(node => node.title));
  }
});
