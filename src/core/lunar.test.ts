import { expect, it } from 'vitest';
import { MAX_LUNAR_YEAR, MIN_LUNAR_YEAR, lunarNewYearStart } from './lunar';

it.each([
  // 1985, 2007 and 2030 come out differently without UTC+7
  [1985, 0, 21],
  [2007, 1, 17],
  [2020, 0, 25],
  [2021, 1, 12],
  [2022, 1, 1],
  [2023, 0, 22],
  [2024, 1, 10],
  [2025, 0, 29],
  [2026, 1, 17],
  [2027, 1, 6],
  [2028, 0, 26],
  [2029, 1, 13],
  [2030, 1, 2],
])('Tết Âm lịch %i đúng ngày', (year, month, day) => {
  expect(new Date(lunarNewYearStart(year))).toEqual(new Date(year, month, day));
});

it('mọi năm được hỗ trợ đều rơi vào khoảng 20/1 đến 22/2', () => {
  for (let year = MIN_LUNAR_YEAR; year <= MAX_LUNAR_YEAR; year++) {
    const start = lunarNewYearStart(year);
    expect(start).toBeGreaterThanOrEqual(new Date(year, 0, 20).getTime());
    expect(start).toBeLessThanOrEqual(new Date(year, 1, 22).getTime());
  }
});

