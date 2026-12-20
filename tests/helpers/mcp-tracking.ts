import assert from 'node:assert/strict';
import type { OpenTvTracker } from '../../server/tracking.ts';
import type { startMockCollector } from './tracking-collector.ts';

export async function assertMcpTracking(
  url: string, projectId: string, tracker: OpenTvTracker, collector: Awaited<ReturnType<typeof startMockCollector>>,
) {
  // 4. MCP HTTP tool call triggers tool_call_finished
  const mcpRes = await fetch(`${url}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'opentv_list_projects', arguments: {} },
    }),
  });
  assert.equal(mcpRes.status, 200);

  await tracker.flush(3000);
  const mcpEvt = collector.events.find((e) => e.event === 'tool_call_finished');
  assert.ok(mcpEvt, 'Expected tool_call_finished event');
  assert.equal(mcpEvt.properties?.tool_name, 'opentv_list_projects');
  assert.equal(mcpEvt.properties?.transport, 'http');
  assert.equal(mcpEvt.properties?.surface, 'external_mcp');
  assert.equal(mcpEvt.properties?.outcome, 'success');

  assert.equal(mcpEvt.properties?.mcp_attempts, undefined);
  const failed = await fetch(`${url}/mcp`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: {
      name: 'opentv_run_node', arguments: {
        projectId, nodeId: 'missing-private-node', idempotencyKey: 'private-receipt',
      },
    } }),
  });
  const reply = (await failed.json()).result;
  assert.equal(reply.structuredContent.retryable, false);
  assert.doesNotMatch(JSON.stringify(reply), /private-receipt|missing-private-node/);
  await tracker.flush(3000);
  const mutations = collector.events.filter(e => e.event === 'tool_call_finished' &&
    e.properties?.tool_name === 'opentv_run_node');
  assert.equal(mutations.length, 1);
  assert.equal(mutations[0].properties?.mcp_attempts, 1);
  assert.equal(mutations[0].properties?.mcp_keyed, true);
  assert.equal(mutations[0].properties?.mcp_retry_action, 'check_state');
  assert.doesNotMatch(JSON.stringify(mutations), /private-receipt|missing-private-node/);
}
