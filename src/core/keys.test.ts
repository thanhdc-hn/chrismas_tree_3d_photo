import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { reduceKey, type KeyEventLike, type ShortcutState } from './keys';

const state: fc.Arbitrary<ShortcutState<string>> = fc.record({
  mode: fc.constantFrom('TREE', 'SCATTER', 'FOCUS'),
  focusTarget: fc.option(fc.string()),
  uiHidden: fc.boolean(),
  debugVisible: fc.boolean(),
  onboardingOpen: fc.boolean(),
});

const anyKey = fc.oneof(
  fc.constantFrom('t', 'T', 's', 'S', 'h', 'H', 'd', 'D', 'Escape'),
  fc.string(),
);

function press(key: string, extra: Partial<KeyEventLike> = {}): KeyEventLike {
  return { key, ctrlKey: false, metaKey: false, altKey: false, targetIsInput: false, ...extra };
}

describe('reduceKey', () => {
  // Feature: react-migration, Property 4: Phím T và S đặt Mode và xóa focusTarget
  it('Property 4: Phím T và S đặt Mode và xóa focusTarget', () => {
    fc.assert(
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

  // Feature: react-migration, Property 5: Phím H và D là phép đảo (toggle)
  it('Property 5: Phím H và D là phép đảo (toggle)', () => {
    fc.assert(
      fc.property(state, fc.constantFrom('h', 'H', 'd', 'D'), (s, key) => {
        const field = key.toLowerCase() === 'h' ? 'uiHidden' : 'debugVisible';
        const once = reduceKey(s, press(key), false);
        expect(once).toEqual({ ...s, [field]: !s[field] });
        expect(reduceKey(once, press(key), false)).toEqual(s);
      }),
      { numRuns: 100 },
    );
  });

  // Feature: react-migration, Property 6: Phím bị bỏ qua không làm đổi trạng thái
  it('Property 6: Phím bị bỏ qua không làm đổi trạng thái', () => {
    const blocked = fc
      .record({
        ctrlKey: fc.boolean(),
        metaKey: fc.boolean(),
        altKey: fc.boolean(),
        targetIsInput: fc.boolean(),
        demoActive: fc.boolean(),
      })
      .filter((flags) => Object.values(flags).some(Boolean));

    fc.assert(
      fc.property(state, anyKey, blocked, (s, key, { demoActive, ...flags }) => {
        const before = structuredClone(s);
        expect(reduceKey(s, press(key, flags), demoActive)).toEqual(before);
        expect(s).toEqual(before);
      }),
      { numRuns: 300 },
    );
  });

  it('Escape chỉ đóng onboarding', () => {
    fc.assert(
      fc.property(state, (s) => {
        expect(reduceKey(s, press('Escape'), false)).toEqual({ ...s, onboardingOpen: false });
      }),
      { numRuns: 100 },
    );
  });

  it('phím lạ trả về đúng tham chiếu cũ', () => {
    fc.assert(
      fc.property(
        state,
        fc.string().filter((k) => !['t', 's', 'h', 'd', 'escape'].includes(k.toLowerCase())),
        (s, key) => {
          expect(reduceKey(s, press(key), false)).toBe(s);
        },
      ),
      { numRuns: 100 },
    );
  });
});
