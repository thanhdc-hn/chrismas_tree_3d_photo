import { blockSize, computeTextPositions, type Point } from './digits';
import { computeRing, VIEW_HALF_HEIGHT, type Frame } from './ring';

/** One row on wide screens, two on portrait phones, where four digits would be tiny. */
function fitYear(aspect: number): { columns: number; digitHeight: number; frame: Frame } {
  const wide = aspect >= 1;
  const columns = wide ? 4 : 2;
  const margin = wide ? 3.5 : 1.8;

  const unit = blockSize(4, columns);
  const visibleWidth = 2 * VIEW_HALF_HEIGHT * aspect;
  const width = Math.min(wide ? 34 : 10.5, Math.max(visibleWidth - 2 * margin - 2.2, 4));
  const digitHeight = width / unit.width;
  // Higher on phones, where the greeting and the buttons fill the bottom
  const centerY = wide ? 1 : 3.7;
  return { columns, digitHeight, frame: { width, height: unit.height * digitHeight, centerY, margin } };
}

export function computeYearPositions(year: number, count: number, aspect: number): Point[] {
  const { columns, digitHeight, frame } = fitYear(aspect);
  return computeTextPositions(String(year), count, { columns, digitHeight, centerY: frame.centerY });
}

export function computeYearPhotoPositions(count: number, aspect: number): Point[] {
  return computeRing(count, fitYear(aspect).frame);
}
