import { uiEnglish } from './node-validation-locale.ts';

/**
 * Friendly English labels for OpenTV MCP tools that have no dedicated classifier case; the
 * fallback label is the raw tool name ("opentv get job"), which is meaningless to a user.
 */
const OPENTV_TOOL_LABELS: Record<string, string> = {
  account_login: 'Signed in to account',
  account_status: 'Checked account status',
  doctor: 'Checked local readiness',
  get_node: 'Inspected canvas node',
  import_asset: 'Imported asset',
  analyze_reference: 'Analyzed reference video',
  inspect_media: 'Inspected media file',
  get_job: 'Checked job status',
  list_jobs: 'Listed background jobs',
  build_3d_sculta: 'Built 3D scene',
  render_3d_views: 'Rendered 3D views',
  open_preview: 'Opened preview',
  local_h3_status: 'Checked local model status',
  stage_update: 'Updated stage',
  read_tool_result: 'Read saved tool result',
};

/** Labels built as `<prefix><target>`; the prefix is translated, the target is user data. */
const LABEL_PREFIXES = [
  'Added node: ', 'Updated node: ', 'Created project: ', 'Created canvas: ', 'Searched web: ',
  'Wrote ', 'Created ', 'Edited ', 'Deleted ', 'Read ', 'Listed ', 'Searched ', 'Fetched ',
] as const;

/** Display label for a non-Chinese UI: friendly English, and Vietnamese while the UI is Vietnamese. */
export function localizeToolLabelForUi(label: string): string {
  const raw = /^(?:opentv[ _])?([a-z0-9_ ]+)$/.exec(label)?.[1]?.replaceAll(' ', '_');
  const friendly = raw ? OPENTV_TOOL_LABELS[raw] : undefined;
  if (friendly) return uiEnglish(friendly);
  const exact = uiEnglish(label);
  if (exact !== label) return exact;
  const built = /^Built workflow \((\d+) nodes\)$/.exec(label);
  if (built) return uiEnglish('Built workflow ({0} nodes)').replace('{0}', built[1]!);
  const prefix = LABEL_PREFIXES.find((p) => label.startsWith(p));
  if (prefix) {
    const translated = uiEnglish(prefix);
    if (translated !== prefix) return translated + label.slice(prefix.length);
  }
  return label;
}

// Unicode escapes keep the server's legacy Chinese summary words out of source literals.
const LEGACY_NODE_SUMMARY = /^\u8282\u70b9 (.+)$/;
const LEGACY_JOB_SUMMARY = /^\u4efb\u52a1 (.+)$/;
const NO_OUTPUT_SUMMARY = /^\w+ completed with no output$/;

/**
 * Summaries the adapters wrote as fixed text ("job-123", "Bash completed with no output").
 * Returns undefined when the text is not one of them. Chinese keeps the stored text.
 */
export function localizeFixedToolSummary(raw: string, isZh: boolean): string | undefined {
  if (isZh) return undefined;
  const node = LEGACY_NODE_SUMMARY.exec(raw);
  if (node) return `${uiEnglish('Node')} ${node[1]}`;
  const job = LEGACY_JOB_SUMMARY.exec(raw);
  if (job) return `${uiEnglish('Job')} ${job[1]}`;
  if (NO_OUTPUT_SUMMARY.test(raw)) return uiEnglish('Completed with no output');
  return undefined;
}
