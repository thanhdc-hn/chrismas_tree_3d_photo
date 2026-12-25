import * as fc from 'fast-check';
import { expect, it } from 'vitest';
import { selectUploadFiles } from './uploads';

// Feature: react-migration, Property 12
it('Property 12: Lọc tệp tải lên', async () => {
  const type = fc.oneof(
    fc.constantFrom('image/png', 'image/jpeg', 'image/', 'image', '', 'text/plain', 'video/mp4', 'x-image/png'),
    fc.string(),
  );
  const files = fc
    .array(type, { maxLength: 40 })
    .map((types) => types.map((t, id) => ({ type: t, id })));

  await fc.assert(
    fc.property(files, fc.integer({ min: -10, max: 50 }), (input, room) => {
      const result = selectUploadFiles(input, room);
      const images = input.filter((f) => /^image\//.test(f.type));

      expect(result).toHaveLength(Math.min(images.length, room > 0 ? room : 0));
      result.forEach((file, i) => expect(file).toBe(images[i]));
    }),
    { numRuns: 300 },
  );
});
