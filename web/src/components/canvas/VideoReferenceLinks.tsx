import { use, useState } from 'react';
import { Dialog } from '@base-ui/react/dialog';
import { PortalContainer } from '../../productRoot';
import { ConfirmDialogStyles } from '../common/ConfirmDialogStyles';
import { Button } from 'open-design-ui/button';
import { referenceLimits, referenceProtocol, type ReferenceLink } from '@shared/video-references';
import type { AssetRef, ModelDescriptor } from '@shared/types';
import { useI18n } from '../../store/useI18n';
import type { NodeMediaInputSummary } from './nodeModeSelection';

export function videoReferenceAsset(asset: AssetRef, mode?: string): AssetRef {
  if (mode !== 'reference-to-video') return asset;
  if (asset.kind === 'video') return { ...asset, role: 'ref_video' };
  if (asset.kind === 'audio') return { ...asset, role: 'ref_audio' };
  return asset;
}

interface Props {
  model?: ModelDescriptor;
  links?: ReferenceLink[];
  media: NodeMediaInputSummary;
  onChange: (value: ReferenceLink[]) => void;
}

export function VideoReferenceLinks({ model, links = [], media, onChange }: Props) {
  const { videoReferences: copy } = useI18n();
  const [open, setOpen] = useState(false);
  if (!Array.isArray(links)) links = [];
  const protocol = model?.compatible?.protocol;
  const supported = model && referenceProtocol(protocol);
  if (!supported && !links.length) return null;
  const limits = supported ? referenceLimits(model) : { videos: 0, audio: 0 };
  const groups = ['video', 'audio'] as const;
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger render={<Button type="button" variant="plain" className="otv-dock-add-ref-btn" data-testid="reference-trigger" />}>
        {copy.title}{links.length ? ' · ' + links.length : ''}
      </Dialog.Trigger>
      <Dialog.Portal container={use(PortalContainer)}>
        <ConfirmDialogStyles />
        <Dialog.Backdrop className="otv-modal-backdrop otv-confirm-backdrop" />
        <Dialog.Viewport className="otv-confirm-viewport">
          <Dialog.Popup className="otv-modal otv-confirm-dialog" data-testid="reference-links">
            <div className="otv-modal-header"><Dialog.Title className="otv-modal-title">{copy.title}</Dialog.Title></div>
            <div className="otv-modal-body" style={{ display: 'grid', gap: 'var(--od-space-12)', overflowY: 'auto' }}>
              <Dialog.Description className="otv-confirm-description">
                {supported && <>{copy.limit} {protocol === 'runway-reference' ? <>{copy.local} {copy.formats}</> : copy.remote} </>}
                {copy.saved}
              </Dialog.Description>
              {groups.map(kind => {
                const rows = links.map((link, index) => ({ ...link, index })).filter(row => row.kind === kind);
                const local = kind === 'video' ? media.videoCount : media.audioCount;
                const limit = kind === 'video' ? limits.videos : limits.audio;
                const move = (index: number, before: number) => {
                  const next = [...links];
                  [next[index], next[before]] = [next[before], next[index]];
                  onChange(next);
                };
                if (!limit && !rows.length) return null;
                return (
                  <div key={kind}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span>{copy[kind]} · {local + rows.length}/{limit}</span>
                      <Button type="button" variant="secondary" size="sm" data-testid={'add-ref-' + kind}
                        disabled={local + rows.length >= limit} onClick={() => onChange([...links, { kind, url: '' }])}>
                        {copy.add}
                      </Button>
                    </div>
                    {rows.map(({ index, url }, i) => (
                      <div key={index} style={{ display: 'flex', gap: 'var(--od-space-4)', marginTop: 'var(--od-space-4)' }}>
                        <input className="otv-input" type="url" autoComplete="off" spellCheck={false} placeholder="https://"
                          aria-label={copy[kind] + ' ' + (local + i + 1)} value={url} style={{ minWidth: 0, flex: 1 }}
                          onChange={event => onChange(links.map((link, j) => j === index ? { kind, url: event.target.value.trim() } : link))} />
                        {i > 0 && <Button type="button" variant="secondary" size="sm" onClick={() => move(index, rows[i - 1].index)}>{copy.earlier}</Button>}
                        <Button type="button" variant="secondary" size="sm" onClick={() => onChange(links.filter((_, j) => index !== j))}>{copy.remove}</Button>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
            <div className="otv-modal-footer">
              <Button type="button" variant="primary" size="sm" data-testid="reference-done" onClick={() => setOpen(false)}>{copy.done}</Button>
            </div>
          </Dialog.Popup>
        </Dialog.Viewport>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
