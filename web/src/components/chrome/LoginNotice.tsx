import { useState } from 'react';
import { Button } from 'open-design-ui/button';
import RiArrowRightUpLine from 'open-design-ui/icons/arrow-right-up-line';
import { safeAuthorizationUrl } from '../../../../shared/account-login.ts';
import { useAppStore } from '../../store/useAppStore';
import { useI18n } from '../../store/useI18n';

function CopyLink({ url }: { url: string }) {
  const t = useI18n().login;
  const [result, setResult] = useState<'copy' | 'copied' | 'copyFailed'>('copy');
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setResult('copied');
    } catch {
      setResult('copyFailed');
    }
  }
  return (
    <>
      {result === 'copyFailed' && (
        <label className="otv-login-copy-fallback">
          <span role="alert">{t.copyFailed}</span>
          <input className="otv-input" readOnly value={url} onFocus={event => event.currentTarget.select()}
            onClick={event => event.currentTarget.select()} />
        </label>
      )}
      <Button size="sm" variant="secondary" data-testid="login-copy" onClick={copy}>
        {result === 'copied' ? t.copied : t.copy}
      </Button>
    </>
  );
}

export function LoginNotice() {
  const notice = useAppStore(s => s.loginNotice);
  const account = useAppStore(s => s.accountStatus);
  const t = useI18n().login;
  const cancel = useAppStore(s => s.cancelLogin);
  const retry = useAppStore(s => s.retryLogin);
  const dismiss = useAppStore(s => s.dismissLoginNotice);
  if (!notice) return null;
  const pending = notice === 'pending';
  const url = pending ? safeAuthorizationUrl(account?.authUrl) : undefined;
  const invalid = pending && account?.authUrl && !url;
  return (
    <section className="otv-login-notice" data-testid="login-notice" data-state={notice} aria-live="polite">
      <strong>OpenDesign</strong>
      <div role="status">{invalid ? t.invalid_authorization_url : t[notice] ?? t.runtime}</div>
      {url && (
        <div>
          {account?.browserOpenFailed && <span>{t.browserFailed} </span>}
          <a href={url} target="_blank" rel="noopener noreferrer" data-testid="login-manual">
            {t.reopen} <RiArrowRightUpLine size={13} aria-hidden="true" />
          </a>
        </div>
      )}
      {notice !== 'starting' && (
        <div className="otv-login-actions">
          <Button size="sm" variant="ghost" disabled={pending && !account?.loginId}
            data-testid="login-cancel" onClick={() => pending ? void cancel() : dismiss()}>
            {pending ? t.cancel : t.dismiss}
          </Button>
          {url ? <CopyLink key={url} url={url} /> : (
            <Button size="sm" variant="secondary" data-testid="login-retry"
              onClick={() => pending && account?.loginId ? void cancel(true) : void retry()}>
              {pending ? t.restart : notice === 'timeout' ? t.renew : t.retry}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
