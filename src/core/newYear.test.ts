import { expect, it } from 'vitest';
import { formatCountdown, msUntilYear, parseYear } from './newYear';

it.each([
  ['2027', 2027],
  ['1000', 1000],
  ['9999', 9999],
  [null, null],
  ['', null],
  ['0999', null],
  ['20270', null],
  ['-2027', null],
  ['2027.5', null],
  ['abcd', null],
])('parseYear(%j) là %j', (value, year) => {
  expect(parseYear(value)).toBe(year);
});

it('đếm tới 0 giờ ngày 1/1 theo giờ địa phương, qua rồi thì là 0', () => {
  expect(msUntilYear(2027, new Date(2026, 11, 31, 23, 59, 50).getTime())).toBe(10_000);
  expect(msUntilYear(2027, new Date(2027, 0, 1).getTime())).toBe(0);
  expect(msUntilYear(2027, new Date(2027, 5, 1).getTime())).toBe(0);
});

it.each([
  [59, '00:00:59'],
  [3661, '01:01:01'],
  [7 * 86400 + 5, '7d 00:00:05'],
])('formatCountdown(%i) là %s', (seconds, text) => {
  expect(formatCountdown(seconds)).toBe(text);
});
