import { MAX_LUNAR_YEAR, MIN_LUNAR_YEAR, lunarNewYearStart } from './lunar';

export type Occasion =
  | { kind: 'christmas' }
  | { kind: 'newYear'; year: number }
  | { kind: 'lunar'; year: number }
  /** Without an age, the cake has plain candles. */
  | { kind: 'birthday'; age: number | null };

export type OccasionKind = Occasion['kind'];

export const CHRISTMAS: Occasion = { kind: 'christmas' };

const MAX_AGE = 150;

// The first valid one wins
const PARAMS = [
  ['age', 'birthday'],
  ['lunar', 'lunar'],
  ['year', 'newYear'],
] as const;

export function parseOccasion(params: URLSearchParams): Occasion {
  for (const [name, kind] of PARAMS) {
    const value = params.get(name);
    const occasion = value === null ? null : createOccasion(kind, value);
    if (occasion) return occasion;
  }
  return CHRISTMAS;
}

/** The URL parameter that brings this occasion back. */
export function occasionParam(occasion: Occasion): [name: string, value: string] | null {
  switch (occasion.kind) {
    case 'christmas':
      return null;
    case 'newYear':
      return ['year', String(occasion.year)];
    case 'lunar':
      return ['lunar', String(occasion.year)];
    case 'birthday':
      return ['age', String(occasion.age ?? '')];
  }
}

/** Returns null when the number does not fit the occasion. */
export function createOccasion(kind: OccasionKind, value: string): Occasion | null {
  const text = value.trim();
  switch (kind) {
    case 'christmas':
      return CHRISTMAS;
    case 'birthday': {
      if (!text) return { kind, age: null };
      const age = /^[1-9]\d{0,2}$/.test(text) ? Number(text) : Infinity;
      return age <= MAX_AGE ? { kind, age } : null;
    }
    case 'newYear':
    case 'lunar': {
      // Four digits only, because the layout has four places
      if (!/^[1-9]\d{3}$/.test(text)) return null;
      const year = Number(text);
      if (kind === 'lunar' && (year < MIN_LUNAR_YEAR || year > MAX_LUNAR_YEAR)) return null;
      return { kind, year };
    }
  }
}

/** The next year to celebrate, as a starting value for the form. */
export function upcomingYear(kind: 'newYear' | 'lunar', now: number): number {
  const year = new Date(now).getFullYear();
  return kind === 'lunar' && lunarNewYearStart(year) > now ? year : year + 1;
}

/** The moment to count down to, in the visitor's time zone. */
export function countdownFor(occasion: Occasion): { label: string; target: number } | null {
  switch (occasion.kind) {
    case 'newYear':
      return { label: String(occasion.year), target: new Date(occasion.year, 0, 1).getTime() };
    case 'lunar':
      return { label: 'Lunar New Year', target: lunarNewYearStart(occasion.year) };
    default:
      return null;
  }
}
