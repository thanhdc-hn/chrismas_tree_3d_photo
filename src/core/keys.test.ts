import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { photoCommand, reduceKey, type KeyEventLike, type ShortcutState } from './keys';

const state: fc.Arbitrary<ShortcutState<string>> = fc.record({
  mode: fc.constantFrom('TREE', 'SCATTER', 'FOCUS'),
  focusTarget: fc.option(fc.string()),
  uiHidden: fc.boolean(),
  debugVisible: fc.boolean(),
  cameraHidden: fc.boolean(),
  onboardingOpen: fc.boolean(),
});

const anyKey = fc.oneof(
  fc.constantFrom('t', 'T', 's', 'S', 'h', 'H', 'd', 'D', 'c', 'C', 'Escape'),
  fc.string(),
);

function press(key: string, extra: Partial<KeyEventLike> = {}): KeyEventLike {
  return { key, ctrlKey: false, metaKey: false, altKey: false, targetIsInput: false, ...extra };
}

describe('reduceKey', () => {
  // Feature: react-migration, Property 4
  it('Property 4: Phím T và S đặt Mode và xóa focusTarget', async () => {
    await fc.assert(
      fc.property(state, fc.constantFrom('t', 'T', 's', 'S'), (s, key) => {
        expect(reduceKey(s, press(key), false)).toEqual({
          ...s,
          mode: key === 't' || key === 'T' ? 'TREE' : 'SCATTER',
          focusTarget: null,
        });
      }),
      { numRuns: 100 },
    );
  });

  // Feature: react-migration, Property 5
  it('Property 5: Phím H, D và C là phép đảo (toggle)', async () => {
    await fc.assert(
      fc.property(state, fc.constantFrom('h', 'H', 'd', 'D', 'c', 'C'), (s, key) => {
        const field = ({ h: 'uiHidden', d: 'debugVisible', c: 'cameraHidden' } as const)[key.toLowerCase() as 'h' | 'd' | 'c'];
        const once = reduceKey(s, press(key), false);
        expect(once).toEqual({ ...s, [field]: !s[field] });
        expect(reduceKey(once, press(key), false)).toEqual(s);
      }),
      { numRuns: 100 },
    );
  });

  // Feature: react-migration, Property 6
  it('Property 6: Phím bị bỏ qua không làm đổi trạng thái', async () => {
    const blocked = fc
      .record({
        ctrlKey: fc.boolean(),
        metaKey: fc.boolean(),
        altKey: fc.boolean(),
        targetIsInput: fc.boolean(),
        demoActive: fc.boolean(),
      })
      .filter((flags) => Object.values(flags).some(Boolean));

    await fc.assert(
      fc.property(state, anyKey, blocked, (s, key, { demoActive, ...flags }) => {
        const before = structuredClone(s);
        expect(reduceKey(s, press(key, flags), demoActive)).toEqual(before);
        expect(s).toEqual(before);
      }),
      { numRuns: 300 },
    );
  });

  it('Escape chỉ đóng onboarding', async () => {
    await fc.assert(
      fc.property(state, (s) => {
        expect(reduceKey(s, press('Escape'), false)).toEqual({ ...s, onboardingOpen: false });
      }),
      { numRuns: 100 },
    );
  });

  it('phím lạ trả về đúng tham chiếu cũ', async () => {
    await fc.assert(
      fc.property(
        state,
        fc.string().filter((k) => !['t', 's', 'h', 'd', 'c', 'escape'].includes(k.toLowerCase())),
        (s, key) => {
          expect(reduceKey(s, press(key), false)).toBe(s);
        },
      ),
      { numRuns: 100 },
    );
  });
});

describe('photoCommand', () => {
  it.each([
    ['p', 'TREE', 'toggle'],
    ['P', 'FOCUS', 'toggle'],
    ['ArrowRight', 'FOCUS', 'next'],
    ['ArrowLeft', 'FOCUS', 'previous'],
    ['ArrowRight', 'TREE', null],
    ['ArrowLeft', 'SCATTER', null],
    ['x', 'FOCUS', null],
  ] as const)('%s khi ở %s → %s', (key, mode, command) => {
    expect(photoCommand(mode, press(key), false)).toBe(command);
  });

  it('bỏ qua phím theo cùng quy tắc với các phím tắt khác', () => {
    for (const key of ['p', 'ArrowRight']) {
      for (const flag of ['ctrlKey', 'metaKey', 'altKey', 'targetIsInput']) {
        expect(photoCommand('FOCUS', press(key, { [flag]: true }), false)).toBeNull();
      }
      expect(photoCommand('FOCUS', press(key), true)).toBeNull();
    }
  });
});
