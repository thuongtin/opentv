import assert from 'node:assert/strict';
import { test } from 'node:test';
import { INTERACTIVE_TEMPLATES } from '../shared/interactive-templates.ts';
import type { InteractiveTemplateMeta } from '../shared/interactive-types.ts';
import { getInteractiveStudioCopy } from '../web/src/i18n/interactive-studio.ts';
import {
  localizeInteractiveTemplateForVi,
  localizeInteractiveTemplatesForVi,
  templateHanLeftovers,
} from '../web/src/i18n/vi/interactive-templates.ts';
import { registerLocaleReader } from '../web/src/i18n/vi/runtime.ts';

const emDash = String.fromCharCode(0x2014);

// Mirrors what the remote catalog (Prism CMS) sends for zh-CN, via workflowTemplateToInteractiveMeta.
const remote: InteractiveTemplateMeta[] = [
  {
    id: 'ig-three-heirs-shura', title: '心动修罗场：三神争宠', subtitle: 'AI 原声真片',
    description: '第一人称高甜都市恋爱互动影游。', aspectRatio: '16:9', nodeCount: 11, endingCount: 5, interactionCount: 3,
    tags: ['AI原声真片', '好感度', '信物拖拽', '多结局'], kind: 'playable', category: '恋爱', difficulty: 'intermediate',
    source: 'prism',
  } as InteractiveTemplateMeta,
  {
    id: 'ig-silent-wedding-hall', title: '囍堂无声：午夜来电', subtitle: '竖屏悬疑真片',
    description: '9:16 竖屏中式民俗悬疑互动影游。', aspectRatio: '9:16', nodeCount: 9, endingCount: 5, interactionCount: 3,
    tags: ['AI原声真片', '画面点选', '连点挑战', '8秒倒计时'], kind: 'playable', category: '悬疑', difficulty: 'intermediate',
    source: 'prism',
  } as InteractiveTemplateMeta,
];

test('vi-VN interactive templates show no Han in category, title, subtitle, description and tags', () => {
  for (const template of [...INTERACTIVE_TEMPLATES, ...remote]) {
    const localized = localizeInteractiveTemplateForVi(template);
    assert.deepEqual(templateHanLeftovers(localized), [], template.id);
    for (const value of [localized.title, localized.subtitle, localized.description, ...localized.tags]) {
      assert.ok(!String(value).includes(emDash), template.id);
    }
  }
});

test('every category tab of the bundled templates is translated', () => {
  const categories = new Set(INTERACTIVE_TEMPLATES.flatMap((item) => (item.category ? [item.category] : [])));
  assert.ok(categories.size >= 6);
  for (const item of localizeInteractiveTemplatesForVi(INTERACTIVE_TEMPLATES)) {
    assert.ok(item.category && !/\p{Script=Han}/u.test(item.category), item.id);
  }
});

test('an unknown remote template keeps its original text and the overlay keeps non-display fields', () => {
  const stranger: InteractiveTemplateMeta = { ...remote[0], id: 'ig-not-in-overlay', title: '未知', tags: ['未知标签'], category: '未知类' };
  const localized = localizeInteractiveTemplateForVi(stranger);
  assert.equal(localized.title, '未知');
  assert.deepEqual(localized.tags, ['未知标签']);
  assert.equal(localized.category, '未知类');
  const known = localizeInteractiveTemplateForVi(remote[0]);
  assert.equal(known.id, remote[0].id);
  assert.equal(known.nodeCount, 11);
  assert.equal(known.endingCount, 5);
  assert.equal(known.aspectRatio, '16:9');
  assert.equal(remote[0].title, '心动修罗场：三神争宠', 'input is not mutated');
});

test('the template count line and hero button are Vietnamese in vi-VN and unchanged elsewhere', () => {
  const template = INTERACTIVE_TEMPLATES[0];
  registerLocaleReader(() => 'vi-VN');
  const vi = getInteractiveStudioCopy('vi-VN');
  assert.equal(
    vi.hub.templateStats({ ...template, nodeCount: 11, interactionCount: 3, endingCount: 5 }),
    '11 cảnh · 3 tương tác · 5 kết thúc',
  );
  assert.equal(vi.hub.tryFeatured('Chuyến tàu'), 'Thử Chuyến tàu');
  assert.equal(
    vi.hub.filmStats({ aspectRatio: '9:16', nodeCount: 4, endingCount: 2 }),
    '9:16 · 4 cảnh · 2 kết thúc',
  );
  registerLocaleReader(() => 'en-US');
  const en = getInteractiveStudioCopy('en-US');
  assert.equal(
    en.hub.templateStats({ ...template, nodeCount: 11, interactionCount: 3, endingCount: 5 }),
    '11 scenes · 3 interactions · 5 endings',
  );
  assert.equal(getInteractiveStudioCopy('zh-CN').hub.tryFeatured('X'), '体验样片《X》');
});

test('a boolean language flag still gets the Vietnamese count line while the UI is Vietnamese', () => {
  registerLocaleReader(() => 'vi-VN');
  const meta = { ...INTERACTIVE_TEMPLATES[0], nodeCount: 2, interactionCount: undefined, endingCount: 1 };
  assert.equal(getInteractiveStudioCopy(false).hub.templateStats(meta), '2 cảnh · — tương tác · 1 kết thúc');
  registerLocaleReader(() => 'en-US');
  assert.equal(getInteractiveStudioCopy(false).hub.templateStats(meta), '2 scenes · — interactions · 1 endings');
});
