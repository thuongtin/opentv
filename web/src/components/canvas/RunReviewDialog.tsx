import { ConfirmDialogStyles } from '../common/ConfirmDialogStyles';
import { use, useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { Button } from 'open-design-ui/button';
import { PortalContainer } from '../../productRoot';
import { useI18n } from '../../store/useI18n';
import { useAppStore, type AppState } from '../../store/useAppStore';
import { LazyStyle } from '../common/LazyStyle';
import { SelectDropdown } from '../common/SelectDropdown';
import runReviewCss from './run-review.css?inline';

export function RunReviewDialog() {
  const pending = useAppStore(s => s.runReview);
  return pending ? <Review key={pending.review.signature} {...pending} /> : null;
}

function Review({ review, notices, finish }: NonNullable<AppState['runReview']>) {
  const { app, upscale: copy, videoUpscale, videoReferences } = useI18n();
  const zh = useAppStore(s => s.locale === 'zh-CN');
  const [selections, setSelections] = useState<Record<string, number>>({});
  const [retries, setRetries] = useState<Record<string, string>>({});
  const unresolved = review.rows.filter(r => (r.state === 'blocked' && !Object.hasOwn(selections, r.id)) ||
    (r.upscale?.retry && !r.upscale.resume && retries[r.id] !== r.upscale.retry)).length;
  const lookupOnly = review.rows.every(r => r.state === 'reuse' || (r.upscale?.resume && !retries[r.id]));
  const count = review.rows.filter(r => r.state !== 'reuse').length;
  return (
    <Dialog.Root open onOpenChange={open => { if (!open) finish(); }}>
      <Dialog.Portal container={use(PortalContainer)}>
        <ConfirmDialogStyles />
        <Dialog.Backdrop className="otv-modal-backdrop otv-confirm-backdrop" />
        <Dialog.Viewport className="otv-confirm-viewport">
          <LazyStyle id="run-review" css={runReviewCss} />
          <Dialog.Popup className="otv-modal otv-confirm-dialog otv-run-review" data-testid="run-review">
            <div className="otv-modal-header">
              <Dialog.Title className="otv-modal-title">{zh ? '运行前检查' : 'Review before running'}</Dialog.Title>
            </div>
            <div className="otv-modal-body">
              <Dialog.Description className="otv-confirm-description">
                {!count ? copy.reused : lookupOnly ? copy.resume : review.rows.some(r => r.videoUpscale) ? videoUpscale.confirm : review.rows.some(r => r.upscale) ? copy.confirm : zh ? '手动选择只对本次运行生效，画布保留原设置。' : 'Your selections apply to this run only. Canvas settings stay unchanged.'}
              </Dialog.Description>
              {notices.map((notice, i) => <div key={i} className="otv-run-row-hint">{notice}</div>)}
              {review.rows.map(row => {
                const selected = Object.hasOwn(selections, row.id);
                const retry = row.upscale?.retry;
                const blocked = (row.state === 'blocked' && !selected) || (retry && !row.upscale?.resume && retries[row.id] !== retry);
                const label = row.state === 'reuse' ? (zh ? '复用成品' : 'Reuse')
                  : blocked ? (zh ? '待处理' : 'Blocked') : (zh ? '将运行' : 'Run');
                return (
                  <div key={row.id} className="otv-run-row" data-state={blocked ? 'blocked' : row.state === 'reuse' ? 'reuse' : 'run'}>
                    <div className="otv-run-row-title"><strong>{row.label}</strong><span>{label}</span></div>
                    {row.videoUpscale && (
                      <>
                        <div>{row.videoUpscale.channel} · {row.videoUpscale.host}</div>
                        <div>{videoUpscale.source} · {row.videoUpscale.resolution?.toUpperCase() ?? row.videoUpscale.outscale + '×'}</div>
                        {row.videoUpscale.sourceHost && <div>{videoUpscale.url} · {row.videoUpscale.sourceHost}</div>}
                      </>
                    )}
                    {row.references && (
                      <>
                        <div>{row.references.channel} · {row.references.host}</div>
                        <div>{videoReferences.summary(row.references.images, row.references.videos, row.references.audio)}</div>
                        {row.references.protocol === 'runway-reference' && <div>{videoReferences.local}</div>}
                        <div className="otv-run-row-hint">{videoReferences.confirm}</div>
                      </>
                    )}
                    {row.upscale && (
                      <>
                        {!lookupOnly && row.upscale.resume && !retries[row.id] && <div>{copy.resume}</div>}
                        <div>{row.upscale.channel} · {row.upscale.host}</div>
                        <div>{copy.image} · {row.upscale.scale}× · {copy.output} {row.upscale.width} × {row.upscale.height} px</div>
                      </>
                    )}
                    {retry && (
                      <label className="otv-run-retry">
                        <input type="checkbox" checked={retries[row.id] === retry} data-testid="review-retry"
                          onChange={event => {
                            const next = { ...retries };
                            if (event.target.checked) next[row.id] = retry;
                            else delete next[row.id];
                            setRetries(next);
                          }} />
                        <span>{row.upscale?.resume ? copy.replace : copy.retry}</span>
                      </label>
                    )}
                    {row.reason && (
                      <>
                        <div className="otv-run-row-hint">
                          {row.reason === 'spec'
                            ? zh ? `当前模型不支持 ${row.current}` : `Unsupported settings · ${row.current}`
                            : zh ? '保留参考图，改用图生图模型' : 'Keep the reference and choose an image editing model'}
                        </div>
                        {row.choices.length > 0 ? (
                          <SelectDropdown
                            ariaLabel={row.label}
                            testId={'review-choice-' + row.id}
                            value={selected ? String(selections[row.id]) : ''}
                            options={row.choices.map((item, i) => ({
                              value: String(i),
                              label: item.model || [item.durationSec && item.durationSec + (zh ? ' 秒' : 's'), item.resolution].filter(Boolean).join(' · '),
                            }))}
                            placeholder={zh ? '选择本次设置' : 'Choose settings'}
                            onValueChange={value => setSelections({ ...selections, [row.id]: Number(value) })}
                          />
                        ) : row.aspectRatios?.length ? (
                          <div>{app.reviewAspectRatio(row.aspectRatios)}</div>
                        ) : <div>{zh ? '没有匹配的模型，请返回画布调整。' : 'No matching model. Edit the canvas to continue.'}</div>}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="otv-modal-footer">
              <Button variant="secondary" size="sm" onClick={() => finish()} data-testid="review-cancel">
                {zh ? '返回画布' : 'Back to canvas'}
              </Button>
              {count > 0 && (
                <Button variant="primary" size="sm" disabled={unresolved > 0}
                  onClick={() => finish({ signature: review.signature, selections, ...(Object.keys(retries).length ? { retries } : {}) })} data-testid="review-run">
                  {unresolved > 0 ? (zh ? `还有 ${unresolved} 项待处理` : `${unresolved} remaining`)
                    : zh ? `运行 ${count} 个节点` : `Run ${count} node${count === 1 ? '' : 's'}`}
                </Button>
              )}
            </div>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
