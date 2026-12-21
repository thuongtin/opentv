import { useEffect, useRef, useState } from 'react';
import { Button } from 'open-design-ui/button';
import { IconButton } from 'open-design-ui/icon-button';
import RiCloseLine from 'open-design-ui/icons/close-line';
import RiFileMusicLine from 'open-design-ui/icons/file-music-line';
import { audioExtensions, transcriptionBase, transcriptionFormat, type TranscriptionTarget } from '@shared/file-transcription';
import { ApiError } from '../../api/client';
import { fileTranscriptionApi } from '../../api/file-transcription';
import { useAppStore } from '../../store/useAppStore';
import { useI18n } from '../../store/useI18n';
import { SelectDropdown } from '../common/SelectDropdown';
import { ModalDialog, ModalTitle } from '../modals/ModalDialog';

export default function FileTranscription({ onClose, onInsert }: { onClose: () => void; onInsert: (text: string) => void }) {
  const { app, fileTranscription: t } = useI18n();
  const providers = useAppStore(state => state.providers);
  const channels = providers.flatMap(p => {
    const base = transcriptionBase(p);
    return base ? [{ value: p.id, label: p.name + ' · ' + base.host }] : [];
  });
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File>();
  const [providerId, setProviderId] = useState('');
  const [target, setTarget] = useState<TranscriptionTarget | null>();
  const [model, setModel] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState('');
  const [copied, setCopied] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const discovery = useRef<AbortController | null>(null);
  useEffect(() => () => {
    discovery.current?.abort();
    pending.current?.abort();
  }, []);

  const choice = target?.models.find(item => item.id === model);
  const loading = !!providerId && target === undefined;
  const selected = providers.find(p => p.id === providerId);
  const stale = target && (!selected || target.name !== selected.name || target.host !== transcriptionBase(selected)?.host);
  const models = stale ? undefined : target?.models;
  const ready = file && target && choice && !stale;

  async function discover(id: string, refresh = false) {
    discovery.current?.abort();
    const controller = new AbortController();
    discovery.current = controller;
    const { signal } = controller;
    setProviderId(id);
    setTarget(undefined);
    setModel('');
    if (file) setError('');
    try {
      if (refresh) {
        const refreshed = await useAppStore.getState().refreshProviders(signal);
        if (signal.aborted) return;
        const channel = useAppStore.getState().providers.find(p => p.id === id);
        if (!refreshed || !channel || !transcriptionBase(channel)) {
          setTarget(null);
          return;
        }
      }
      const next = await fileTranscriptionApi.transcriptionTarget(id, signal);
      if (!signal.aborted) setTarget(next.providerId === id ? next : null);
    } catch {
      if (!signal.aborted) setTarget(null);
    }
  }

  async function submit() {
    if (!ready || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError('');
    try {
      const result = await fileTranscriptionApi.transcribeFile(file, {
        kind: 'audio', count: 1, providerId, name: target.name, host: target.host, model, binding: choice.binding,
      }, controller.signal);
      if (!controller.signal.aborted) setText(result.text);
    } catch (err) {
      if (controller.signal.aborted) return;
      const rejected = err instanceof ApiError && [400, 413, 415].includes(err.status);
      setError(rejected ? t.notSent : t.failed);
      setProviderId('');
      setModel('');
      setTarget(undefined);
      if (err instanceof ApiError && err.status === 400) await useAppStore.getState().refreshProviders(controller.signal);
    } finally {
      pending.current = null;
      setBusy(false);
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setError('');
    } catch {
      setError(t.copyFailed);
    }
  }

  return <ModalDialog className="otv-modal otv-modal-sm" onDismiss={onClose} busy={busy} testId="file-transcription">
    <div className="otv-modal-header">
      <ModalTitle className="otv-modal-title">{t.title}</ModalTitle>
      <IconButton type="button" variant="ghost" size="xs" disabled={busy} aria-label={app.close}
        onClick={onClose} icon={<RiCloseLine size={16} aria-hidden="true" />} />
    </div>
    <div className="otv-modal-body otv-form-stack" style={{ gap: 'var(--od-space-16)', overflowWrap: 'anywhere' }}>
      {text ? <label className="otv-form-stack">
        {t.result}
        <textarea className="otv-textarea" rows={8} readOnly value={text} data-testid="transcript" />
      </label> : <>
        <div className="otv-form-stack">
          <input type="file" hidden ref={input} accept={audioExtensions.map(ext => '.' + ext).join(',')}
            data-testid="transcription-file" disabled={busy} onChange={event => {
              const next = event.target.files?.[0];
              event.target.value = '';
              if (!next) return;
              const valid = transcriptionFormat(next);
              setFile(valid ? next : undefined);
              setError(valid ? '' : t.invalid);
            }} />
          <Button type="button" variant="secondary" disabled={busy} onClick={() => input.current?.click()}
            icon={<RiFileMusicLine size={16} aria-hidden="true" />}>{file ? t.change : t.choose}</Button>
          <span className="otv-muted">{file?.name ?? t.formats}</span>
        </div>
        <div className="otv-form-stack">
          {t.channel}
          <SelectDropdown value={providerId} options={channels} placeholder={t.selectChannel} disabled={busy || !channels.length}
            testId="transcription-channel" ariaLabel={t.channel} onValueChange={id => void discover(id)} />
          {!channels.length && <span className="otv-muted">{t.setup}</span>}
        </div>
        <div className="otv-form-stack">
          {t.model}
          <SelectDropdown value={stale ? '' : model} options={models?.map(m => ({ value: m.id, label: m.id })) ?? []}
            testId="transcription-model" ariaLabel={t.model} disabled={busy || !models?.length}
            placeholder={loading ? app.loading : t.selectModel} onValueChange={setModel} />
          {(target === null || stale) && <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--od-space-8)' }}>
            <span role="alert">{t.unavailable}</span>
            <Button type="button" variant="secondary" size="sm" data-testid="transcription-retry"
              disabled={busy || !channels.some(channel => channel.value === providerId)}
              onClick={() => void discover(providerId, true)}>{t.retry}</Button>
          </div>}
          {models?.length === 0 && <span role="status">{t.empty}</span>}
        </div>
        {ready && <div role="status" style={{
          background: 'var(--otv-inset)', borderRadius: 'var(--otv-radius-sm)', padding: 'var(--od-space-12)',
        }}>{t.review(target.name, target.host, model)}</div>}
      </>}
      {error && <div role="alert" style={{ color: 'var(--otv-danger)' }}>{error}</div>}
    </div>
    <div className="otv-modal-footer" style={{ flexWrap: 'wrap' }}>
      {text ? <>
        <Button type="button" variant="secondary" onClick={() => void copy()}>{copied ? app.copied : app.copy}</Button>
        <Button type="button" variant="primary" data-testid="transcription-insert" onClick={() => onInsert(text)}>{t.insert}</Button>
      </> : <>
        <Button type="button" variant="secondary" disabled={busy} onClick={onClose}>{app.cancel}</Button>
        <Button type="button" variant="primary" data-testid="transcription-confirm" disabled={!ready || busy}
          loading={busy} onClick={() => void submit()}>{busy ? t.sending : t.send}</Button>
      </>}
    </div>
  </ModalDialog>;
}
