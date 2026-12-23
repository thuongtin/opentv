import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mapPrismPublicationToTemplates, type PrismTemplatePublicationDoc } from '../shared/prism-templates.ts';
import { workflowTemplateToInteractiveMeta } from '../shared/interactive-cms.ts';
import { localizeWorkflowTemplate } from '../server/projects/templates-interactive.ts';
import { localizeCanvasTemplateForVi } from '../web/src/i18n/vi/canvas-templates.ts';
import { isMultiEpisodeLabel } from '../web/src/components/home/templateHelpers.ts';
import type { WorkflowTemplate } from '../shared/types.ts';

const HAN = /\p{Script=Han}/u;
const dictionary = JSON.parse(
  readFileSync(new URL('../web/src/i18n/vi/canvas-templates.json', import.meta.url), 'utf8'),
) as Record<string, Record<string, unknown>> & { templates: Record<string, { name: string; description: string }> };
const [KNOWN_ID, known] = Object.entries(dictionary.templates)[0]!;

function card(id: string, name: string, extra: Record<string, unknown> = {}) {
  return { id, name, summary: `${name} 简介`, isVisible: true, ...extra };
}

function workflow(label: string, prompt: string) {
  return { nodes: [{ id: 'n1', type: 'image', position: { x: 0, y: 0 }, data: { label, prompt } }], edges: [] };
}

const publication = {
  resourceId: 'r',
  environment: 'test',
  channel: 'test',
  publicationId: 'p',
  defaultLocale: 'zh-CN',
  content: {
    'zh-CN': {
      templates: [
        card(KNOWN_ID, '中文一', {
          tags: ['爱情', 'ig-shape-x'],
          episodesLabel: '单集',
          creationPrompt: '中文提示词',
          workflow: workflow('开场', '中文节点提示词'),
        }),
        card('new-template', '中文二', { tags: ['爱情'], workflow: workflow('开场', '提示') }),
      ],
    },
    en: {
      templates: [
        card(KNOWN_ID, 'English one', {
          summary: 'About one',
          tags: ['Romance'],
          episodesLabel: 'Single Episode',
          creationPrompt: 'English prompt',
          workflow: workflow('Opening', 'English node prompt'),
        }),
        card('new-template', 'English two', { summary: 'About two', tags: ['Romance'], workflow: workflow('Opening', 'p') }),
      ],
    },
  },
} as unknown as PrismTemplatePublicationDoc;

test('untranslated vi-VN and English catalogs use the en rows and keep prompts untouched', () => {
  for (const locale of ['vi-VN', 'en-US']) {
    const [first, second] = mapPrismPublicationToTemplates(publication, locale);
    assert.equal(first!.name, 'English one');
    assert.equal(first!.description, 'About one');
    assert.equal(first!.episodesLabel, 'Single Episode');
    assert.deepEqual(first!.tags, ['ig-shape-x', 'Romance']);
    assert.equal(first!.nodes[0]!.data.label, 'Opening');
    assert.equal(first!.nodes[0]!.data.prompt, '中文节点提示词');
    assert.equal(first!.creationPrompt, '中文提示词');
    assert.equal(second!.name, 'English two');
  }
  assert.equal(mapPrismPublicationToTemplates(publication, 'zh-CN')[0]!.name, '中文一');
});

test('the Vietnamese overlay translates known templates and leaves new ones in English', () => {
  const [first, second] = mapPrismPublicationToTemplates(publication, 'vi-VN').map(localizeCanvasTemplateForVi);
  assert.equal(first!.name, known.name);
  assert.equal(first!.description, known.description);
  assert.equal(first!.i18n?.['vi-VN']?.name, known.name);
  assert.equal(first!.nodes[0]!.data.prompt, '中文节点提示词');
  assert.equal(first!.creationPrompt, '中文提示词');
  assert.equal(second!.name, 'English two');
  assert.equal(second!.description, 'About two');
  const saved = { ...first!, source: 'custom', name: 'My copy' } as WorkflowTemplate;
  assert.equal(localizeCanvasTemplateForVi(saved), saved);
});

test('built-in templates and genre labels fall back to English for vi-VN', () => {
  const template = {
    name: '中文',
    description: '说明',
    tags: [],
    i18n: { 'en-US': { name: 'English', description: 'About' }, 'zh-CN': { name: '中文', description: '说明' } },
  } as unknown as WorkflowTemplate;
  assert.equal(localizeWorkflowTemplate(template, 'vi-VN').name, 'English');
  assert.equal(localizeWorkflowTemplate(template, 'zh-CN').name, '中文');
  const interactive = { ...template, id: 'x', tags: ['interactive-story', 'ig-genre:suspense'], nodes: [] };
  assert.doesNotMatch(workflowTemplateToInteractiveMeta(interactive, 'vi-VN').category!, HAN);
  assert.match(workflowTemplateToInteractiveMeta(interactive, 'zh-CN').category!, HAN);
});

test('the dictionary has no Han characters and no empty entries', () => {
  const walk = (value: unknown, path: string): void => {
    if (typeof value === 'string') {
      assert.ok(value.trim(), `${path} is empty`);
      assert.doesNotMatch(value, HAN, path);
      assert.ok(!value.includes('\u2014'), `${path} has an em dash`);
      return;
    }
    const entries = Object.entries(value as object);
    assert.ok(entries.length, `${path} has no entries`);
    for (const [key, child] of entries) walk(child, `${path}.${key}`);
  };
  walk(dictionary, 'dictionary');
});

test('serial episode labels are detected in English and Vietnamese', () => {
  for (const label of ['Episodes 1–6 Series', 'Full Series Omnibus', 'Trọn bộ toàn tập', 'Loạt tập 1–6', 'Tập 1–104', '连载']) {
    assert.equal(isMultiEpisodeLabel(label), true, label);
  }
  for (const label of ['Single Episode', 'Episode 4', 'Chapter 1', 'Một tập', 'Tập 1', 'Chương 1', '单集', undefined]) {
    assert.equal(isMultiEpisodeLabel(label), false, String(label));
  }
});
