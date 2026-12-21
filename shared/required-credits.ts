export const requiredCreditsLabel = /\brequired\s+credits\s*[:=]\s*/i;

export function extractRequiredCredits(message?: string | null): number | undefined {
  if (!message || /estimated\s+required\s+credits|"price_is_estimate"\s*:\s*true/i.test(message)) return;
  const parts = message.split(requiredCreditsLabel);
  if (parts.length !== 2) return;
  const match = /^(\d+)\.?(?=\s*(?:$|[")]))/.exec(parts[1]);
  const credits = Number(match?.[1]);
  return Number.isSafeInteger(credits) && credits > 0 ? credits : undefined;
}
