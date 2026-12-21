/**
 * Short language rule appended to the end of the OpenTV Agent system prompt. The base prompt is
 * written in Chinese, so without this the model answers (and writes tool-step descriptions) in
 * Chinese regardless of the user's UI language. Chinese and unknown locales keep the prompt as is.
 */
const INSTRUCTIONS: Record<string, string> = {
  'vi-VN': [
    'Ngôn ngữ giao diện của người dùng là tiếng Việt.',
    'Hãy trả lời người dùng, viết mô tả cho từng bước (kể cả mô tả lệnh Bash và lời gọi công cụ), tiêu đề kế hoạch, thẻ lựa chọn và mọi thông báo bằng tiếng Việt có dấu.',
    'Chỉ giữ nguyên tên công cụ, mã định danh, đường dẫn và nội dung người dùng yêu cầu viết bằng ngôn ngữ khác.',
  ].join(' '),
  'en-US': [
    "The user's interface language is English.",
    'Reply to the user, write every step description (including Bash command descriptions and tool-call descriptions), plan titles, choice cards and all notices in English.',
    'Keep tool names, identifiers, paths and any content the user asked for in another language unchanged.',
  ].join(' '),
};

export function agentLanguageInstruction(locale: string | undefined): string {
  return (locale && INSTRUCTIONS[locale]) || '';
}

export function withAgentLanguageInstruction(systemPrompt: string, locale: string | undefined): string {
  const instruction = agentLanguageInstruction(locale);
  return instruction ? `${systemPrompt}\n\n${instruction}` : systemPrompt;
}
