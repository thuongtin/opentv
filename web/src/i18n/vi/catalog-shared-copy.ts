import dshTextErrors from '../../../../shared/dsh-text-errors.json' with { type: 'json' };
import videoErrorCopy from '../../../../shared/video-error-copy.json' with { type: 'json' };
import referenceLinkCopy from '../../../../shared/reference-link-copy.json' with { type: 'json' };
import localImageErrors from '../../../../shared/local-image-errors.json' with { type: 'json' };

type LocaleBlock = { [key: string]: string | LocaleBlock };

/** English -> Vietnamese for shared JSON copy, so callers that only hold the English text still localize. */
function fromBlocks(blocks: LocaleBlock): Record<string, string> {
  const entries: Record<string, string> = {};
  for (const block of Object.values(blocks)) {
    if (typeof block === 'string') continue;
    const english = block['en-US'] ?? block.en;
    const vietnamese = block['vi-VN'];
    if (typeof english === 'string' && typeof vietnamese === 'string') entries[english] = vietnamese;
    else Object.assign(entries, fromBlocks(block));
  }
  return entries;
}

export const viSharedCopy: Record<string, string> = {
  ...fromBlocks(dshTextErrors),
  ...fromBlocks(videoErrorCopy),
  ...fromBlocks(referenceLinkCopy),
  ...fromBlocks(localImageErrors),
};
