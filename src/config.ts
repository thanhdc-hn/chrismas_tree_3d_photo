/** Cấu hình toàn cục. Muốn chỉnh hiệu ứng thì gần như chỉ cần sửa tệp này. */
import type { Config } from './types';

export const CONFIG: Config = {
  colors: {
    bg: 0x050d1a, // xanh nửa đêm
    fog: 0x050d1a,
    champagneGold: 0xffd966,
    deepGreen: 0x03180a,
    accentRed: 0x990000,
  },

  /**
   * Số hạt theo năng lực thiết bị. Mọi hạt đều dùng InstancedMesh nên số draw call luôn nhỏ;
   * nút thắt thật sự là số ma trận phải tính bằng JS mỗi khung hình.
   */
  quality: {
    high: { count: 1500, dustCount: 2000, snowCount: 1000, pixelRatio: 2 },
    medium: { count: 1000, dustCount: 1200, snowCount: 600, pixelRatio: 1.5 },
    low: { count: 700, dustCount: 700, snowCount: 400, pixelRatio: 1 },
  },

  particles: {
    treeHeight: 24,
    treeRadius: 8,
  },

  camera: {
    z: 50,
    minDistance: 15,
    maxDistance: 120,
  },

  photos: {
    maxCount: 120, // chặn việc chọn thư mục hàng nghìn ảnh làm tràn bộ nhớ GPU
    loops: 3, // số vòng xoắn của dải ảnh quanh cây
    placeholderCount: 5, // số ảnh giữ chỗ khi không nạp được ảnh nào
  },

  preload: {
    /**
     * Tương đối với `import.meta.env.BASE_URL`. Đặt ảnh vào public/images/ rồi liệt kê tên tệp
     * trong manifest.json (xem manifest.example.json). Không có tệp này thì bỏ qua im lặng.
     */
    manifest: 'images/manifest.json',

    // Ảnh mẫu từ Unsplash khi không có ảnh cục bộ
    fallbackImages: [
      'https://images.unsplash.com/photo-1543589077-47d81606c1bf?q=80&w=600',
      'https://images.unsplash.com/photo-1576919228236-a097c32a5cd4?q=80&w=600',
      'https://images.unsplash.com/photo-1512389142860-9c449e58a543?q=80&w=600',
    ],
  },

  gestures: {
    fistExtensionRatio: 1.5,
    openExtensionRatio: 1.7,
    pinchRatio: 0.35,
    minHandSize: 0.02,
  },
};
