import { parseGreeting } from './greeting';

export interface CardFields {
  to: string;
  message: string;
  year: number | null;
}

/** Leaves out empty fields, so the page does not show them. */
export function buildCardLink(origin: string, { to, message, year }: CardFields): string {
  const greeting = parseGreeting(to, message);
  const params = [
    ['year', year === null ? '' : String(year)],
    ['to', greeting?.to],
    ['msg', greeting?.message],
  ]
    .filter(([, value]) => value)
    .map(([name, value]) => `${name}=${encode(value!)}`);
  return `${origin}/${params.length ? `?${params.join('&')}` : ''}`;
}

/** Also escapes punctuation, which chat apps cut off the end of links or read as formatting. */
function encode(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*._~]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}
