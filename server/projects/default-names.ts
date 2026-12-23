import { normalizeForkLocale } from '../../shared/fork-defaults.ts';
import { parseUiLocale } from '../../shared/ui-preferences.ts';
import names from './default-names.json' with { type: 'json' };
import shots from '../../shared/shot-names.json' with { type: 'json' };

export function isDefaultSessionTitle(title: string) {
  return Object.values(names).some(entry => entry.session === title);
}

async function resolveCreationLocale(request?: string, settings?: () => Promise<string | undefined>) {
  const requested = parseUiLocale(request);
  if (requested && requested !== 'system') return requested;
  // Fork: a saved zh/ja/ko/system preference migrates to vi-VN and the OS language is ignored.
  return normalizeForkLocale(await settings?.());
}

export async function creationNames(request?: string, settings?: () => Promise<string | undefined>) {
  const locale = await resolveCreationLocale(request, settings);
  return {
    ...names[locale], ...shots[locale], nodes: { ...names[locale].nodes, director: names[locale].director }, locale,
    canvasName(index = 1, existing = new Set<string>()) {
      while (Object.values(names).some(({ canvas }) => existing.has(`${canvas} ${index}`))) index++;
      return `${names[locale].canvas} ${index}`;
    },
  };
}
