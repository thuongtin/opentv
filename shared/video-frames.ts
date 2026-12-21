import type { AssetRole } from './types.ts';

// Legacy ordering cannot establish the two named positions required by Runway.
export function explicitFrameIssue(entries: readonly { role?: AssetRole; targetHandle?: string }[]) {
  const roles = entries.map(({ role, targetHandle }) => targetHandle && targetHandle !== 'in'
    ? targetHandle : role === 'end_frame' ? 'last_frame' : role);
  if (!roles.includes('first_frame')) return roles.includes('last_frame') ? 'video_flf_missing_first_frame' : 'video_flf_missing_frames';
  if (!roles.includes('last_frame')) return 'video_flf_missing_last_frame';
  if (roles.length !== 2) return 'video_frame_reference_conflict';
}

export function resolveFirstLastFrameEntries<
  T extends { key: string; role?: AssetRole; targetHandle?: string },
>(entries: readonly T[]): { firstFrame?: T; lastFrame?: T } {
  if (entries.length === 0) return {};

  const handleFirst = entries.find((entry) => entry.targetHandle === 'first_frame');
  const handleLast = entries.find((entry) => entry.targetHandle === 'last_frame');

  // Only legacy handles (absent or 'in') and local inputAssets (no handle) participate in
  // implicit first/last frame fallback; semantic 'ref_image' and unknown handles never do.
  const legacyEntries = entries.filter(
    (entry) => !entry.targetHandle || entry.targetHandle === 'in',
  );

  const dedupeByKey = (list: readonly T[]): T[] => {
    const out: T[] = [];
    const seen = new Set<string>();
    for (const item of list) {
      if (!seen.has(item.key)) {
        seen.add(item.key);
        out.push(item);
      }
    }
    return out;
  };

  const uniqueLegacy = dedupeByKey(legacyEntries);

  const explicitRoleEnd = legacyEntries.find((entry) => entry.role === 'end_frame');
  const explicitRoleFirst = legacyEntries.find((entry) => entry.role === 'first_frame');

  const endBoundaryKey = (handleLast ?? explicitRoleEnd)?.key;
  const firstFrame =
    handleFirst ??
    explicitRoleFirst ??
    uniqueLegacy.find((entry) => entry.key !== endBoundaryKey);

  const roleEndAfterFirst = legacyEntries.find(
    (entry) =>
      entry.role === 'end_frame' &&
      entry !== firstFrame &&
      (entry.key !== firstFrame?.key || firstFrame?.role === 'first_frame' || firstFrame?.targetHandle === 'first_frame'),
  );

  const lastFrame =
    handleLast ??
    roleEndAfterFirst ??
    (firstFrame
      ? uniqueLegacy.find((entry) => entry.key !== firstFrame.key)
      : undefined);

  return { firstFrame, lastFrame };
}
