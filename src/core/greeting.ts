export interface Greeting {
  /** Either one may be empty, never both. */
  to: string;
  message: string;
}

export const MAX_NAME = 40;
export const MAX_MESSAGE = 200;

export function parseGreeting(to: string | null, message: string | null): Greeting | null {
  const greeting = { to: clean(to, MAX_NAME), message: clean(message, MAX_MESSAGE) };
  return greeting.to || greeting.message ? greeting : null;
}

function clean(text: string | null, maxLength: number): string {
  // Cs matches half an emoji, which a field's maxLength can leave behind and encodeURIComponent rejects
  const singleLine = (text ?? '').replace(/\p{Cs}/gu, '').replace(/[\s\p{Cc}]+/gu, ' ').trim();
  // By code point, so an emoji is never cut in half
  return [...singleLine].slice(0, maxLength).join('').trim();
}

/** Breaks between words only; a word wider than maxWidth gets its own line. */
export function wrapText(text: string, maxWidth: number, measure: (line: string) => number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(' ').filter(Boolean)) {
    const longer = line ? `${line} ${word}` : word;
    if (line && measure(longer) > maxWidth) {
      lines.push(line);
      line = word;
    } else {
      line = longer;
    }
  }
  if (line) lines.push(line);
  return lines;
}
