import dshTextErrors from '../../../../shared/dsh-text-errors.json' with { type: 'json' };
import videoErrorCopy from '../../../../shared/video-error-copy.json' with { type: 'json' };

type LocaleBlock = Record<string, string>;

/** English -> Vietnamese for shared JSON copy, so callers that only hold the English text still localize. */
function fromBlocks(blocks: Record<string, LocaleBlock>): Record<string, string> {
  const entries: Record<string, string> = {};
  for (const block of Object.values(blocks)) {
    const english = block['en-US'];
    const vietnamese = block['vi-VN'];
    if (english && vietnamese) entries[english] = vietnamese;
  }
  return entries;
}

export const viSharedCopy: Record<string, string> = {
  ...fromBlocks(dshTextErrors),
  ...fromBlocks(videoErrorCopy),
};
