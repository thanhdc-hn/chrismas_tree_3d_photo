import { parseGreeting, type Greeting } from './greeting';
import { parseOccasion, type Occasion } from './occasion';

export interface UrlOptions {
  demo: boolean;
  debug: boolean;
  forcedQuality: string | null;
  forcedDelegate: string | null;
  occasion: Occasion;
  greeting: Greeting | null;
}

export function parseUrlOptions(search: string): UrlOptions {
  const params = new URLSearchParams(search);
  return {
    demo: params.get('demo') === '1',
    debug: params.get('debug') === '1',
    forcedQuality: params.get('quality'),
    forcedDelegate: params.get('delegate'),
    occasion: parseOccasion(params),
    greeting: parseGreeting(params.get('to'), params.get('msg')),
  };
}
