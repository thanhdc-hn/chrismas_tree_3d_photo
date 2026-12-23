import * as fc from 'fast-check';
import { expect, it } from 'vitest';
import { parseManifest } from './manifest';

// Feature: react-migration, Property 10: parseManifest chỉ trả chuỗi
it('Property 10: parseManifest chỉ trả chuỗi', () => {
  const json = fc.oneof(fc.jsonValue(), fc.array(fc.oneof(fc.string(), fc.jsonValue())));
  fc.assert(
    fc.property(json, (value) => {
      const expected: string[] = [];
      if (Array.isArray(value)) {
        for (const item of value) if (typeof item === 'string') expected.push(item);
      }
      expect(parseManifest(value)).toEqual(expected);
    }),
    { numRuns: 300 },
  );
});

it('coi giá trị không phải mảng là rỗng', () => {
  for (const value of [null, undefined, 'a.jpg', 3, { 0: 'a.jpg', length: 1 }]) {
    expect(parseManifest(value)).toEqual([]);
  }
});
