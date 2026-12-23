export interface LayoutParams {
  treeHeight: number;
  treeRadius: number;
  loops: number;
}

// Without this, photos stack in one column when count is a multiple of loops
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

const OUTSET = 3;

export function computePhotoPositions(
  count: number,
  { treeHeight, treeRadius, loops }: LayoutParams,
): { x: number; y: number; z: number }[] {
  const usedHeight = treeHeight * 0.9;
  const stepY = usedHeight / count;

  return Array.from({ length: count }, (_, i) => {
    const y = -usedHeight / 2 + stepY * i + stepY / 2;
    const h = (y + treeHeight / 2) / treeHeight;
    const r = Math.max(treeRadius * (1 - h), 1) + OUTSET;
    const angle = h * Math.PI * 2 * loops + i * GOLDEN_ANGLE;
    return { x: Math.cos(angle) * r, y, z: Math.sin(angle) * r };
  });
}
