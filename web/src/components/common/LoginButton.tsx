import { Button, type ButtonProps } from 'open-design-ui/button';
import { loginInProgress } from '../../store/login-poll';
import { useAppStore } from '../../store/useAppStore';
import { useI18n } from '../../store/useI18n';

export function LoginButton({ children, loading, labelClassName, ...props }: ButtonProps & { labelClassName?: string }) {
  const busy = useAppStore(loginInProgress);
  const t = useI18n();
  const label = busy ? t.login.busy : children;
  return (
    <Button {...props} loading={busy || loading} aria-label={busy ? t.login.busy : props['aria-label']}>
      {labelClassName ? <span className={labelClassName}>{label}</span> : label}
    </Button>
  );
}
