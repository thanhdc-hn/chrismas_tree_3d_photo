import { expect, it } from 'vitest';
import { formatCountdown } from './countdown';

it.each([
  [59, '00:00:59'],
  [3661, '01:01:01'],
  [7 * 86400 + 5, '7d 00:00:05'],
])('formatCountdown(%i) là %s', (seconds, text) => {
  expect(formatCountdown(seconds)).toBe(text);
});
