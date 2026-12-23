export interface LayoutParams {
  treeHeight: number;
  treeRadius: number;
  loops: number;
}

/**
 * Nếu góc chỉ phụ thuộc độ cao thì khi số ảnh là bội của `loops`, các ảnh lệch nhau đúng
 * nguyên vòng và xếp chồng thành một cột. Cộng thêm góc vàng để luôn tản đều.
 */
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

/** Ảnh nổi ra ngoài thân cây một khoảng này. */
const OUTSET = 3;

/** Xếp ảnh theo đường xoắn ốc quanh mặt nón của cây. */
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
