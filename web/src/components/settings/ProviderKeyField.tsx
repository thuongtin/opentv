import { useState } from 'react';
import RiEyeLine from 'open-design-ui/icons/eye-line';
import RiEyeOffLine from 'open-design-ui/icons/eye-off-line';
import { IconButton } from 'open-design-ui/icon-button';
import type { ProviderConfig } from '@shared/types';
import { byok } from '../../i18n/byok';
import imagineArtCopy from '../../../../shared/imagineart-copy.json' with { type: 'json' };
import { useAppStore } from '../../store/useAppStore';

/** The built-in ImagineArt note is stored in English; show it in the UI language until the user edits it. */
export function providerNote(provider: ProviderConfig, locale: keyof typeof imagineArtCopy.providerNote) {
  const copy = imagineArtCopy.providerNote;
  return provider.notes === copy['en-US'] ? copy[locale] : provider.notes;
}

export function ProviderKeyField({ provider, value, busy, onEdit, onBlur }: {
  provider: ProviderConfig;
  value: string;
  busy: boolean;
  onEdit: (key: string) => void;
  onBlur: () => void;
}) {
  const [visible, setVisible] = useState(false);
  const copy = byok[useAppStore(state => state.locale)];
  const Eye = visible ? RiEyeOffLine : RiEyeLine;
  return (
    <label className="otv-sc-field">
      <span className="otv-sc-field-label">
        API Key{' '}
        {provider.apiKeyPreview && (
          <span style={{ color: 'var(--otv-success)', marginLeft: 'var(--od-space-4)' }}>
            ({provider.apiKeyPreview})
          </span>
        )}
      </span>
      <div className="otv-sc-input-wrap">
        <input type={visible ? 'text' : 'password'} value={value} disabled={busy}
          onBlur={onBlur} onChange={event => onEdit(event.target.value)}
          placeholder={provider.hasApiKey ? copy.replace : 'sk-...'} />
        <IconButton type="button" variant="ghost" size="xs" aria-label={visible ? copy.hide : copy.show}
          icon={<Eye size={13} aria-hidden="true" />} onClick={() => setVisible(!visible)} />
      </div>
    </label>
  );
}
