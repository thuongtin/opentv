import { viDictionary } from './catalog-dictionary.ts';
import { viTables } from './catalog-tables.ts';
import { viValidation } from './catalog-validation.ts';
import { viUi } from './catalog-ui.ts';
import { viInline } from './catalog-inline.ts';
import { viInline2 } from './catalog-inline-2.ts';
import { viInline3 } from './catalog-inline-3.ts';
import { viInline4 } from './catalog-inline-4.ts';
import { viHan } from './catalog-han.ts';
import { viCoverage } from './catalog-coverage.ts';
import { viLocalH3 } from './catalog-local-h3.ts';
import { viMisc } from './catalog-misc.ts';
import { viInteractive } from './catalog-interactive.ts';
import { viAgentTools } from './catalog-agent-tools.ts';
import { viSharedCopy } from './catalog-shared-copy.ts';
import { viUpstream019 } from './catalog-upstream-0-1-9.ts';
import { viUpstream0112 } from './catalog-upstream-0-1-12.ts';

/**
 * English source text -> Vietnamese. Placeholders `{0}`, `{1}` mark template
 * expressions of inline strings; dictionary strings keep their own `{name}` tokens.
 * Add new parts in `catalog-*.ts` and spread them here.
 */
export const viCatalog: Record<string, string> = {
  ...viInteractive,
  ...viTables,
  ...viValidation,
  ...viDictionary,
  ...viInline,
  ...viInline2,
  ...viInline3,
  ...viInline4,
  ...viUi,
  ...viHan,
  ...viMisc,
  ...viCoverage,
  ...viLocalH3,
  ...viSharedCopy,
  ...viAgentTools,
  ...viUpstream019,
  ...viUpstream0112,
};
