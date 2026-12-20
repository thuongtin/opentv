import assert from 'node:assert/strict';
import test from 'node:test';
import { formatConsumerAgentError, formatAgentToolSummary } from '../shared/agent-utils.ts';
import { classifyNodeError, nodeErrorHookId } from '../web/src/utils/monetization.ts';
import { formatUserError, humanizeVideoDownloadErrorForAdaptation } from '../web/src/utils/errorDisplay.ts';
import { isOpenDesignVideoDownloadError, videoDownloadAdaptRecoveryMessage } from '../shared/video-download-error.ts';
import { classifyDiagnosticError } from '../server/diagnostics.ts';
import { OpenDesignMediaError } from '../server/providers/opendesign.ts';
import { operationFailure } from '../server/workflows/http-jobs.ts';
import { ApiError } from '../web/src/api/job-poll.ts';
import { linkBilling } from '../web/src/utils/linkBilling.ts';

const forbidden = /未扣费|not charged|no charge/i;

function assertDownloadFailureCopy(text: string, locale: 'zh-CN' | 'en-US') {
  assert.doesNotMatch(text, forbidden);
  if (locale === 'zh-CN') assert.match(text, /视频已生成但下载失败/);
  else assert.match(text, /video was generated.*downloading failed/i);
}

test('video download failures never use pre-charge quota copy for 402 or 429 responses', () => {
  for (const body of ['{"code":"video_concurrency_limit_exceeded"}', '{"code":"tier_limit_exceeded"}', '{"code":"rate_limited"}']) {
    const serverError = new OpenDesignMediaError('video', 429, body, undefined, undefined, 'download');
    assert.match(serverError.message, /OpenDesign video download HTTP 429/i);
    const failure = operationFailure(serverError);
    assert.deepEqual(failure, { status: 429, code: 'rate_limited', phase: 'download' });
    const apiError = new ApiError(serverError.message, 429, failure);
    assert.equal(isOpenDesignVideoDownloadError(apiError), true);
    assert.equal(classifyNodeError(apiError), undefined);
    assertDownloadFailureCopy(formatUserError(apiError, 'zh-CN'), 'zh-CN');
    assertDownloadFailureCopy(formatUserError(apiError, 'en-US'), 'en-US');
    assertDownloadFailureCopy(formatConsumerAgentError(serverError.message, true).summary, 'zh-CN');
    assertDownloadFailureCopy(formatConsumerAgentError(serverError.message, false).summary, 'en-US');
    assertDownloadFailureCopy(formatAgentToolSummary({ tool: 'opentv_run_workflow', summary: serverError.message }, true)!, 'zh-CN');
  }
});

test('video download HTTP 401 remains an expired-session message', () => {
  const raw = 'OpenDesign video download HTTP 401: session expired';
  const zh = formatUserError(raw, 'zh-CN', { errorCode: 'insufficient_balance' });
  const en = formatUserError(raw, 'en-US', { errorCode: 'rate_limited' });
  assert.match(zh, /登录已过期/);
  assert.match(en, /session expired/i);
  assert.doesNotMatch(zh, forbidden);
  assert.doesNotMatch(en, forbidden);
  assert.match(formatConsumerAgentError(raw, true).summary, /登录已过期/);
  assert.match(formatConsumerAgentError(raw, false).summary, /session expired/i);
  assert.equal(classifyNodeError(new Error(raw)), 'auth_expired');
  assert.equal(classifyNodeError({ phase: 'download', status: 401 }), 'auth_expired');
  assert.match(formatUserError(raw, 'zh-CN', { errorCode: 'auth_expired' }), /登录已过期/);
  assert.match(formatUserError({ phase: 'download', message: raw, body: { authExpired: true } }, 'zh-CN'), /登录已过期/);
});

test('download phase objects bypass billing classification and still get the recovery copy', () => {
  const error = {
    phase: 'download',
    status: 402,
    message: 'finished video is unavailable',
    body: { code: 'insufficient_balance' },
  };
  assert.equal(isOpenDesignVideoDownloadError(error), true);
  assert.equal(classifyNodeError(error), undefined);
  assertDownloadFailureCopy(formatUserError(error, 'zh-CN'), 'zh-CN');
  assert.equal(classifyDiagnosticError({ ...error, message: 'OpenDesign video download HTTP 402: {"code":"insufficient_balance"}' }).category, 'media_error');
  assert.deepEqual(classifyDiagnosticError('HTTP 500 OpenDesign video download HTTP 402: {"code":"insufficient_balance"}'), {
    category: 'media_error',
    httpStatus: 500,
  });
  assert.deepEqual(operationFailure(new OpenDesignMediaError('video', 402, '{"code":"insufficient_balance"}', undefined, undefined, 'download')), {
    status: 402,
    phase: 'download',
  });
  assert.equal(operationFailure(new OpenDesignMediaError('video', 403, 'tier_limit_exceeded', undefined, undefined, 'download')), undefined);
  assert.equal(operationFailure(new OpenDesignMediaError('video', 409, 'conflict', undefined, undefined, 'download')), undefined);
  assert.equal(classifyDiagnosticError('OpenDesign video download HTTP 429: {"code":"rate_limited"}').category, 'media_error');
  assert.equal(classifyDiagnosticError({ phase: 'download', status: 401, message: 'session expired' }).category, 'auth_required');
});

test('adaptation download failures use recovery copy and preserve auth copy', () => {
  assert.match(videoDownloadAdaptRecoveryMessage(true), /可取回原视频/);
  assert.match(videoDownloadAdaptRecoveryMessage(false), /retrieve the original video/i);
  assert.match(humanizeVideoDownloadErrorForAdaptation('OpenDesign video download HTTP 429: rate_limited')!, /可取回原视频/);
  assert.match(humanizeVideoDownloadErrorForAdaptation('OpenDesign video download HTTP 401: session expired')!, /登录已过期/);
});

test('video download toast never carries a billing card that hides its recovery copy', async () => {
  const error = new ApiError('OpenDesign video download HTTP 402: {"code":"insufficient_balance"}', 402, {
    status: 402,
    phase: 'download',
    billing: { code: 'insufficient_balance', rechargeUrl: 'https://go.open-design.ai/' },
  });
  assert.equal(isOpenDesignVideoDownloadError(error), true);
  assert.equal(classifyNodeError(error), undefined);
  assert.equal(linkBilling(error), undefined);
  assert.equal(nodeErrorHookId('insufficient_balance', true), null);
  assert.equal(nodeErrorHookId('tier_limit_exceeded', true), null);
  assert.equal(nodeErrorHookId('insufficient_balance', false), 'node_402_topup');
});

test('download auth errors retain auth classification through nested API response objects', () => {
  assert.equal(classifyNodeError({ phase: 'download', message: 'OpenDesign video download HTTP 401: session expired' }), 'auth_expired');
  assert.equal(classifyNodeError({ body: { phase: 'download', status: 401, authExpired: true } }), 'auth_expired');
});
