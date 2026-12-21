import { useCallback, useEffect, useState } from 'react';
import RiRefreshLine from 'open-design-ui/icons/refresh-line';
import { Button } from 'open-design-ui/button';
import { isMusePoolProvider, type MusePoolStatusSnapshot } from '@shared/muse-pool';
import type { ModelDescriptor, ProviderConfig } from '@shared/types';
import { api } from '../../api/client';
import { musePoolText, type MusePoolCopy } from '../../i18n/muse-pool';
import { useAppStore } from '../../store/useAppStore';
import { ModelAvatar } from '../common/BrandIcons';
import { LocalH3Card } from './LocalH3Card';

type Load = { state: 'loading' } | { state: 'done'; status: MusePoolStatusSnapshot };

function statusLine(copy: MusePoolCopy, load: Load) {
  if (load.state === 'loading') return { tone: '', label: copy.checking };
  const { status } = load;
  if (status.ok) return { tone: status.paused ? 'otv-badge-warning' : 'otv-badge-success', label: status.paused ? copy.paused : copy.connected };
  if (status.error === 'unauthorized') return { tone: 'otv-badge-danger', label: copy.unauthorized };
  if (status.error === 'http' && status.httpStatus) return { tone: 'otv-badge-danger', label: copy.httpError(status.httpStatus) };
  if (status.error === 'invalid') return { tone: 'otv-badge-danger', label: copy.invalid };
  return { tone: 'otv-badge-warning', label: copy.unreachable };
}

function capability(copy: MusePoolCopy, model: ModelDescriptor) {
  if (model.modality === 'text') return copy.text;
  if (model.modality === 'image') return copy.image;
  const durations = model.capabilities?.durations ?? [];
  return copy.video(durations.join(', '));
}

const show = (value: number | undefined) => value === undefined ? '-' : String(value);

/** Muse Pool replaces the local H3 setup card: gateway, live pool counts and the three Muse models. */
export function MusePoolCard({ providerId, models, refreshKey }: {
  providerId: string;
  models: ModelDescriptor[];
  /** Changes after the header Test button runs, so the counts follow it. */
  refreshKey?: unknown;
}) {
  const copy = musePoolText(useAppStore((s) => s.locale));
  const [load, setLoad] = useState<Load>({ state: 'loading' });

  const refresh = useCallback(async (signal?: { cancelled: boolean }) => {
    setLoad({ state: 'loading' });
    const status = await api.getMusePoolStatus(providerId).catch((): MusePoolStatusSnapshot => ({ ok: false, error: 'unreachable' }));
    if (!signal?.cancelled) setLoad({ state: 'done', status });
  }, [providerId]);

  useEffect(() => {
    const signal = { cancelled: false };
    void refresh(signal);
    return () => { signal.cancelled = true; };
  }, [refresh, refreshKey]);

  const status = load.state === 'done' ? load.status : undefined;
  const line = statusLine(copy, load);
  const rows: Array<[string, string]> = [
    [copy.gateway, status?.gateway ?? '127.0.0.1:8317/v1'],
    ...(status?.ok ? [
      [copy.readyAccounts, copy.accountsValue(show(status.readyAccounts), show(status.totalAccounts))],
      [copy.cooldown, show(status.cooldownAccounts)],
      [copy.runningJobs, show(status.runningJobs)],
      [copy.concurrency, show(status.maxConcurrency)],
    ] as Array<[string, string]> : []),
  ];
  const museModels = models.filter(model => model.providerId === providerId);

  return (
    <div className="otv-card otv-card-pad otv-muse-pool-card" data-testid="muse-pool-card">
      <div className="otv-form-row otv-muse-pool-head">
        <div className="otv-muse-pool-heading">
          <strong>{copy.title}</strong>
          <span className="otv-muted">{copy.subtitle}</span>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          loading={load.state === 'loading'}
          icon={load.state === 'loading' ? undefined : <RiRefreshLine size={13} aria-hidden="true" />}
          onClick={() => void refresh()}
          data-testid="muse-pool-refresh"
        >
          <span>{copy.refresh}</span>
        </Button>
      </div>

      <dl className="otv-muse-pool-grid">
        <div className="otv-muse-pool-pair">
          <dt>{copy.status}</dt>
          <dd><span className={`otv-badge ${line.tone}`} data-testid="muse-pool-status" role="status">{line.label}</span></dd>
        </div>
        {rows.map(([label, value]) => (
          <div key={label} className="otv-muse-pool-pair">
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      {status && !status.ok && status.error !== 'invalid' && (
        <div className="otv-go-notice" data-testid="muse-pool-hint">{copy.openHint}</div>
      )}

      {museModels.length > 0 && (
        <div className="otv-muse-pool-models">
          <div className="otv-sc-field-label">{copy.models}</div>
          <ul>
            {museModels.map(model => (
              <li key={model.id} data-testid="muse-pool-model">
                <ModelAvatar modelId={model.id} providerId={providerId} size="xs" />
                <span className="otv-muse-pool-model-name">{model.name}</span>
                <span className="otv-muted">{capability(copy, model)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Muse Pool shares the local-video kind with the H3 runtimes, but the H3 setup card does not apply to it. */
export function LocalVideoProviderCard({ provider, models, refreshKey }: { provider: ProviderConfig; models: ModelDescriptor[]; refreshKey?: unknown }) {
  return isMusePoolProvider(provider)
    ? <MusePoolCard providerId={provider.id} models={models} refreshKey={refreshKey} />
    : <LocalH3Card />;
}
