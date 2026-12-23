import assert from 'node:assert/strict';
import { test } from 'node:test';
import { imageInputKey, unchangedRejectedImage } from '../shared/rejected-image.ts';
import type { CanvasDocument, CanvasNode, StoryEntity } from '../shared/types.ts';
import { evaluateCanvasNodeAvailability } from '../web/src/components/canvas/nodeModelAvailability.ts';

for (const locked of [false, true]) {
  test('planned ' + (locked ? 'locked character' : 'connected image') + ' refresh allows downstream generation', () => {
    const frame: CanvasNode = {
      id: 'image', type: 'image', position: { x: 0, y: 0 },
      data: { label: 'Frame', nodeType: 'image', status: 'completed', outputAssets: [
        { id: 'ref', kind: 'image', name: 'frame', relativePath: 'assets/frame.png', createdAt: '' },
      ] },
    };
    const node: CanvasNode = {
      id: 'shot', type: 'video', position: { x: 1, y: 0 },
      data: { label: 'Shot', nodeType: 'video', status: 'error', mode: 'image-to-video', model: 'movie', providerId: 'atlascloud' },
    };
    const entities: StoryEntity[] = [{ id: 'actor', name: 'Actor', kind: 'character', description: '', visualPrompt: '', refNodeId: frame.id }];
    const canvas: CanvasDocument = {
      id: 'canvas', projectId: 'project', name: 'Plan', nodes: [frame, node], createdAt: '', updatedAt: '',
      edges: locked ? [] : [{ id: 'edge', source: frame.id, target: node.id }],
      consistencyLock: { locked, characterIds: ['actor'] },
    };
    node.data.rejectedImage = { key: imageInputKey(canvas, node, entities) };
    assert.notEqual(node.data.rejectedImage.key, '[]');
    const availability = (...ids: string[]) => evaluateCanvasNodeAvailability({
      node, canvas, entities, forExecution: true, plannedNodeIds: new Set(ids), modelsLoaded: true, modelWarnings: [],
      models: [{ id: 'movie', name: 'Movie', displayName: 'Movie', providerId: 'atlascloud', providerKind: 'atlascloud',
        modality: 'video', supportedModes: ['image-to-video'], categories: ['IMAGE-TO-VIDEO'], costTier: 'standard', available: true }],
      providers: [{ id: 'atlascloud', kind: 'atlascloud', name: 'AtlasCloud', enabled: true, hasApiKey: true }],
      accountStatus: undefined, isZh: false,
    });
    assert.equal(availability(node.id, 'other').ready, false);
    assert.equal(availability(node.id, frame.id).ready, true);
  });
}

test('a rejected input stays blocked across Windows and POSIX path separators', () => {
  const frame = { id: 'ref', kind: 'image' as const, name: 'frame', relativePath: 'assets\\frame.png', createdAt: '' };
  const shot: CanvasNode = {
    id: 'shot', type: 'video', position: { x: 0, y: 0 },
    data: { label: 'Shot', nodeType: 'video', status: 'error', mode: 'image-to-video', inputAssets: [frame] },
  };
  shot.data.rejectedImage = { key: imageInputKey(undefined, shot) };
  frame.relativePath = 'assets/frame.png';
  assert.ok(unchangedRejectedImage(undefined, shot));
});
