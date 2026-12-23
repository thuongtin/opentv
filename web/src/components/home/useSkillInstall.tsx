import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { Button } from 'open-design-ui/button';
import type { SkillDetail, SkillRecord } from '@shared/skill-catalog';
import { useSkillsStore } from '../../store/useSkillsStore';
import { useI18n } from '../../store/useI18n';

type Host = 'agents' | 'claude';

export function useSkillInstall(setDetail: Dispatch<SetStateAction<SkillDetail | null>>) {
  const t = useI18n().skillCatalog;
  const install = useSkillsStore(s => s.installSkill);
  const [installingId, setInstallingId] = useState<string | null>(null);
  const [pending, setPending] = useState<{ id: string; host: Host }>();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (pending) dialog.current?.showModal();
  }, [pending]);

  async function run(id: string, host: Host, force: boolean) {
    if (installingId) return;
    setInstallingId(`${id}:${host}`);
    try {
      const result = await install(id, host, force);
      if (!result) return;
      if (typeof result === 'object') {
        setDetail(prev => prev?.id === id ? result : prev);
        setPending({ id, host });
        return;
      }
      const refreshed = useSkillsStore.getState().skills.find(s => s.id === id);
      if (refreshed) setDetail(prev => prev?.id === id ? {
        ...prev, ...refreshed, updateState: refreshed.updateState, overwriteHosts: refreshed.overwriteHosts,
      } : prev);
    } finally {
      setInstallingId(null);
    }
  }

  function handleInstallOne(skill: SkillRecord, host: Host) {
    if (skill.overwriteHosts?.includes(host)) setPending({ id: skill.id, host });
    else void run(skill.id, host, false);
  }

  const confirmation = pending && (
    <dialog ref={dialog} className="otv-skills-dialog otv-skills-dialog--sm"
      aria-labelledby="skill-overwrite-title" aria-describedby="skill-overwrite-warning"
      data-testid="skill-overwrite-dialog" onClose={() => setPending(undefined)}>
      <div className="otv-skills-import-body">
        <h2 className="otv-skills-import-title" id="skill-overwrite-title">{t.overwrite}</h2>
        <div>{pending.id} · {pending.host}</div>
        <div id="skill-overwrite-warning">{t.warning}</div>
        <div className="otv-skills-import-footer">
          <Button variant="secondary" data-testid="skill-keep" onClick={() => dialog.current?.close()}>{t.keep}</Button>
          <Button variant="danger" data-testid="skill-replace" onClick={() => {
            dialog.current?.close();
            void run(pending.id, pending.host, true);
          }}>{t.overwrite}</Button>
        </div>
      </div>
    </dialog>
  );
  return { confirmation, installingId, handleInstallOne };
}
