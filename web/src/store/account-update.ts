import type { AccountStatus } from '../../../shared/types.ts';
import type { AppState } from './useAppStore';

export function accountAccessChanged(prev: AccountStatus | null, next: AccountStatus) {
  return prev?.accountScope !== next.accountScope || prev?.signedIn !== next.signedIn || prev?.userId !== next.userId ||
    prev?.email !== next.email || prev?.workspaceId !== next.workspaceId ||
    prev?.workspaceRole !== next.workspaceRole || prev?.plan !== next.plan ||
    prev?.billing?.planStatus !== next.billing?.planStatus;
}

export function accountUpdate(state: AppState, accountStatus: AccountStatus) {
  const changed = accountAccessChanged(state.accountStatus, accountStatus);
  return {
    accountStatus,
    ...(accountStatus.signedIn ? { loginNotice: undefined } : {}),
    loginIncomplete: false,
    sessionExpired: accountStatus.signedIn || changed ? false : state.sessionExpired,
    ...(changed ? {
      models: state.models.filter((model) => model.providerKind !== 'opendesign-account'),
      modelWarnings: state.modelWarnings.filter((warning) => warning.providerId !== 'opendesign-account'),
      modelsLoaded: false,
      modelsStatus: 'loading' as const,
    } : {}),
  };
}
