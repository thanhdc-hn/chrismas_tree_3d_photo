import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildCardLink } from './cardLink';
import { parseGreeting } from './greeting';
import { parseUrlOptions } from './urlOptions';

const ORIGIN = 'https://example.com';

describe('buildCardLink', () => {
  it('ô trống thì không có trong link', () => {
    expect(buildCardLink(ORIGIN, { to: '', message: ' \n ', year: null })).toBe(`${ORIGIN}/`);
    expect(buildCardLink(ORIGIN, { to: '', message: '', year: 2027 })).toBe(`${ORIGIN}/?year=2027`);
    expect(buildCardLink(ORIGIN, { to: 'Lan', message: '', year: null })).toBe(`${ORIGIN}/?to=Lan`);
    expect(buildCardLink(ORIGIN, { to: '', message: 'Hi', year: null })).toBe(`${ORIGIN}/?msg=Hi`);
  });

  it('nửa emoji bị cắt ở cuối ô thì bỏ đi, không báo lỗi', () => {
    expect(buildCardLink(ORIGIN, { to: 'Lan🎄'.slice(0, 4), message: '', year: null })).toBe(`${ORIGIN}/?to=Lan`);
  });

  it('mở link ra đúng nội dung đã nhập, link không chứa ký tự dễ bị ứng dụng chat cắt', () => {
    fc.assert(
      fc.property(
        fc.string({ unit: 'binary', maxLength: 60 }),
        fc.string({ unit: 'binary', maxLength: 250 }),
        fc.option(fc.integer({ min: 1000, max: 9999 })),
        (to, message, year) => {
          const link = buildCardLink(ORIGIN, { to, message, year });
          expect(link.slice(ORIGIN.length)).toMatch(/^\/(\?[\w%&=-]+)?$/);
          expect(parseUrlOptions(new URL(link).search)).toMatchObject({ year, greeting: parseGreeting(to, message) });
        },
      ),
    );
  });
});
