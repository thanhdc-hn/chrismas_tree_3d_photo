import { parseGreeting, type Greeting } from './greeting';
import { parseYear } from './newYear';

export interface UrlOptions {
  demo: boolean;
  debug: boolean;
  forcedQuality: string | null;
  forcedDelegate: string | null;
  /** Set in New Year mode, null in Christmas mode. */
  year: number | null;
  greeting: Greeting | null;
}

export function parseUrlOptions(search: string): UrlOptions {
  const params = new URLSearchParams(search);
  return {
    demo: params.get('demo') === '1',
    debug: params.get('debug') === '1',
    forcedQuality: params.get('quality'),
    forcedDelegate: params.get('delegate'),
    year: parseYear(params.get('year')),
    greeting: parseGreeting(params.get('to'), params.get('msg')),
  };
}
