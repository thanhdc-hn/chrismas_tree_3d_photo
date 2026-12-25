import { expect, it } from 'vitest';
import { chooseDelegate, isIOS } from './platform';

const mac = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15';
const PLATFORMS = {
  windows: { userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/143.0 Safari/537.36', maxTouchPoints: 10 },
  mac: { userAgent: mac, maxTouchPoints: 0 },
  ipad: { userAgent: mac, maxTouchPoints: 5 },
  iphone: { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1', maxTouchPoints: 5 },
  android: { userAgent: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/143.0 Mobile Safari/537.36', maxTouchPoints: 5 },
};

it.each([
  ['windows', 'GPU', false],
  ['mac', 'GPU', false],
  ['ipad', 'CPU', true],
  ['iphone', 'CPU', true],
  ['android', 'CPU', false],
] as const)('%s dùng %s', (name, delegate, ios) => {
  expect(chooseDelegate(null, PLATFORMS[name])).toBe(delegate);
  expect(isIOS(PLATFORMS[name])).toBe(ios);
});

it('ép được bằng URL, giá trị lạ thì tự chọn', () => {
  expect(chooseDelegate('gpu', PLATFORMS.android)).toBe('GPU');
  expect(chooseDelegate('CPU', PLATFORMS.windows)).toBe('CPU');
  expect(chooseDelegate('npu', PLATFORMS.windows)).toBe('GPU');
});
