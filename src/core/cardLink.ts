import { parseGreeting } from './greeting';
import { occasionParam, type Occasion } from './occasion';

export interface CardFields {
  to: string;
  message: string;
  occasion: Occasion;
}

/** Leaves out empty fields, so the page does not show them. */
export function buildCardLink(origin: string, { to, message, occasion }: CardFields): string {
  const greeting = parseGreeting(to, message);
  // The occasion is kept even without a value: ?age= is a cake with plain candles
  const params = [
    occasionParam(occasion),
    greeting?.to ? ['to', greeting.to] : null,
    greeting?.message ? ['msg', greeting.message] : null,
  ]
    .filter((param) => param !== null)
    .map(([name, value]) => `${name}=${encode(value)}`);
  return `${origin}/${params.length ? `?${params.join('&')}` : ''}`;
}

/** Also escapes punctuation, which chat apps cut off the end of links or read as formatting. */
function encode(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*._~]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}
