// Ho Ngoc Duc's algorithm for the Vietnamese lunar calendar, reduced to finding the first day of a year.
// Vietnam's UTC+7 matters: in some years other time zones give another day.
const TIME_ZONE = 7;
const LUNAR_MONTH = 29.530588853;
const FIRST_NEW_MOON = 2415021.076998695;
const UNIX_EPOCH_JD = 2440588;
const DAY_MS = 86_400_000;

export const MIN_LUNAR_YEAR = 1900;
export const MAX_LUNAR_YEAR = 2199;

/** Midnight at the start of Lunar New Year, in the visitor's time zone. */
export function lunarNewYearStart(year: number): number {
  const previous = lunarMonth11(year - 1);
  const next = lunarMonth11(year);
  const k = Math.floor(0.5 + (previous - FIRST_NEW_MOON) / LUNAR_MONTH);
  const hasLeapMonth = next - previous > 365;
  // The new year is two months after month 11, or three with a leap month in between
  const offset = hasLeapMonth && leapMonthOffset(previous) <= 2 ? 3 : 2;

  const date = new Date((newMoonDay(k + offset) - UNIX_EPOCH_JD) * DAY_MS);
  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()).getTime();
}

/** The month that contains the winter solstice. */
function lunarMonth11(year: number): number {
  const lastDay = Date.UTC(year, 11, 31) / DAY_MS + UNIX_EPOCH_JD;
  const k = Math.floor((lastDay - 2415021) / LUNAR_MONTH);
  const day = newMoonDay(k);
  return sunSector(day) >= 9 ? newMoonDay(k - 1) : day;
}

function leapMonthOffset(month11: number): number {
  const k = Math.floor((month11 - FIRST_NEW_MOON) / LUNAR_MONTH + 0.5);
  let i = 1;
  let sector = sunSector(newMoonDay(k + i));
  let last: number;
  do {
    last = sector;
    i++;
    sector = sunSector(newMoonDay(k + i));
  } while (sector !== last && i < 14);
  return i - 1;
}

/** Julian day number of the k-th new moon since January 1900. */
function newMoonDay(k: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;

  const mean =
    2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3 + 0.00033 * sin(166.56 + 132.87 * T - 0.009173 * T2);
  const correction =
    (0.1734 - 0.000393 * T) * sin(M) + 0.0021 * sin(2 * M) -
    0.4068 * sin(Mpr) + 0.0161 * sin(2 * Mpr) - 0.0004 * sin(3 * Mpr) +
    0.0104 * sin(2 * F) - 0.0051 * sin(M + Mpr) - 0.0074 * sin(M - Mpr) +
    0.0004 * sin(2 * F + M) - 0.0004 * sin(2 * F - M) - 0.0006 * sin(2 * F + Mpr) +
    0.001 * sin(2 * F - Mpr) + 0.0005 * sin(2 * Mpr + M);
  const deltaT = -0.000278 + 0.000265 * T + 0.000262 * T2;
  return Math.floor(mean + correction - deltaT + 0.5 + TIME_ZONE / 24);
}

/** Which twelfth of its yearly path the sun is in at the start of that day, 0 to 11. */
function sunSector(day: number): number {
  const T = (day - 0.5 - TIME_ZONE / 24 - 2451545) / 36525;
  const T2 = T * T;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const mean = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  const center =
    (1.9146 - 0.004817 * T - 0.000014 * T2) * sin(M) + (0.019993 - 0.000101 * T) * sin(2 * M) + 0.00029 * sin(3 * M);
  const longitude = (((mean + center) % 360) + 360) % 360;
  return Math.floor(longitude / 30);
}

function sin(degrees: number): number {
  return Math.sin((degrees * Math.PI) / 180);
}
