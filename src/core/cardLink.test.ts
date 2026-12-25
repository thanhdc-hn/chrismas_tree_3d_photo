import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { buildCardLink } from './cardLink';
import { parseGreeting } from './greeting';
import { CHRISTMAS, type Occasion } from './occasion';
import { parseUrlOptions } from './urlOptions';

const ORIGIN = 'https://example.com';

const year = fc.integer({ min: 1900, max: 2199 });
const occasions: fc.Arbitrary<Occasion> = fc.oneof(
  fc.constant(CHRISTMAS),
  fc.record({ kind: fc.constant('newYear' as const), year }),
  fc.record({ kind: fc.constant('lunar' as const), year }),
  fc.record({ kind: fc.constant('birthday' as const), age: fc.option(fc.integer({ min: 1, max: 150 })) }),
);

describe('buildCardLink', () => {
  it('ô trống thì không có trong link', () => {
    expect(buildCardLink(ORIGIN, { to: '', message: ' \n ', occasion: CHRISTMAS })).toBe(`${ORIGIN}/`);
    expect(buildCardLink(ORIGIN, { to: '', message: '', occasion: { kind: 'birthday', age: null } })).toBe(`${ORIGIN}/?age=`);
    expect(buildCardLink(ORIGIN, { to: '', message: '', occasion: { kind: 'newYear', year: 2027 } })).toBe(`${ORIGIN}/?year=2027`);
    expect(buildCardLink(ORIGIN, { to: 'Lan', message: '', occasion: CHRISTMAS })).toBe(`${ORIGIN}/?to=Lan`);
    expect(buildCardLink(ORIGIN, { to: '', message: 'Hi', occasion: CHRISTMAS })).toBe(`${ORIGIN}/?msg=Hi`);
  });

  it('nửa emoji bị cắt ở cuối ô thì bỏ đi, không báo lỗi', () => {
    expect(buildCardLink(ORIGIN, { to: 'Lan🎄'.slice(0, 4), message: '', occasion: CHRISTMAS })).toBe(`${ORIGIN}/?to=Lan`);
  });

  it('mở link ra đúng nội dung đã nhập, link không chứa ký tự dễ bị ứng dụng chat cắt', () => {
    fc.assert(
      fc.property(
        fc.string({ unit: 'binary', maxLength: 60 }),
        fc.string({ unit: 'binary', maxLength: 250 }),
        occasions,
        (to, message, occasion) => {
          const link = buildCardLink(ORIGIN, { to, message, occasion });
          expect(link.slice(ORIGIN.length)).toMatch(/^\/(\?[\w%&=-]+)?$/);
          expect(parseUrlOptions(new URL(link).search)).toMatchObject({ occasion, greeting: parseGreeting(to, message) });
        },
      ),
    );
  });
});
