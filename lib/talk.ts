// 온수달의 말에서 {…} 자리를 채운다.
export const fill = (text: string, words: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (all, key: string) => String(words[key] ?? all));
