export interface ChatTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface GeminiContent {
  role: 'user' | 'model';
  parts: { text: string }[];
}

/** Gemini wants turns that start with the user and alternate roles: drop a leading assistant turn, merge neighbours. */
export const toGeminiContents = (history: ChatTurn[], message: string): GeminiContent[] => {
  const contents: GeminiContent[] = [];

  for (const turn of [...history, { role: 'user' as const, content: message }]) {
    const role = turn.role === 'assistant' ? 'model' : 'user';
    const last = contents.at(-1);

    if (!last && role === 'model') continue;
    if (last && last.role === role) last.parts[0].text += `\n\n${turn.content}`;
    else contents.push({ role, parts: [{ text: turn.content }] });
  }

  return contents;
};
