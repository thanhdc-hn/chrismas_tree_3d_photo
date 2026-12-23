/** Ảnh trên cây: nạp, đóng khung vàng kiểu polaroid và xếp theo đường xoắn ốc. */
import * as THREE from 'three';
import { parseManifest } from '../core/manifest';
import { computePhotoPositions } from '../core/photoLayout';
import { selectUploadFiles } from '../core/uploads';
import type { SceneContext } from './context';
import { Particle } from './particle';
import { createPlaceholderTexture } from './utils';

/** Cạnh dài của ảnh; cạnh còn lại theo tỉ lệ ảnh gốc để không bị méo. */
const PHOTO_SIZE = 1.2;

export class PhotoManager {
  private readonly group = new THREE.Group();
  private readonly loader = new THREE.TextureLoader();
  // Khung dùng chung cho mọi ảnh, mỗi ảnh chỉ tạo thêm một mặt phẳng.
  private readonly frameGeometry = new THREE.BoxGeometry(1.4, 1.4, 0.05);
  private readonly frameMaterial: THREE.MeshStandardMaterial;
  private readonly photos: {
    particle: Particle;
    plane: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
    texture: THREE.Texture;
  }[] = [];
  private layoutQueued = false;
  private disposed = false;

  constructor(private readonly ctx: SceneContext) {
    this.frameMaterial = new THREE.MeshStandardMaterial({
      color: ctx.config.colors.champagneGold,
      metalness: 1.0,
      roughness: 0.1,
    });
    ctx.mainGroup.add(this.group);
  }

  count(): number {
    return this.photos.length;
  }

  /** Một ảnh ngẫu nhiên làm mục tiêu cho Mode FOCUS. */
  pickRandom(): THREE.Object3D | null {
    if (!this.photos.length) return null;
    return this.photos[Math.floor(Math.random() * this.photos.length)].particle.mesh;
  }

  /** Nạp ảnh trong manifest, không có manifest thì nạp ảnh mẫu, hỏng hết thì dùng ảnh giữ chỗ. */
  async loadInitialPhotos(): Promise<void> {
    const { preload, photos } = this.ctx.config;
    const base = import.meta.env.BASE_URL;

    const names = await readManifest(base + preload.manifest);
    if (this.disposed) return;

    const urls = names.length ? names.map((name) => `${base}images/${name}`) : preload.fallbackImages;
    await Promise.all(urls.map((url) => this.load(url, url)));

    if (this.disposed || this.count() > 0) return;
    console.info('[tree] Không nạp được ảnh nào, dùng ảnh giữ chỗ. Đặt ảnh vào public/images/ và liệt kê trong manifest.json để thay.');
    for (let i = 0; i < photos.placeholderCount; i++) this.addTexture(createPlaceholderTexture(i));
  }

  /** Thêm các tệp ảnh người dùng chọn; phần vượt `maxCount` bị bỏ qua. */
  addFiles(files: readonly File[]): void {
    const { maxCount } = this.ctx.config.photos;
    const room = maxCount - this.count();
    const images = selectUploadFiles(files, Infinity);
    const accepted = selectUploadFiles(images, room);
    if (accepted.length < images.length) {
      console.warn(`[tree] Đã chọn ${images.length} ảnh, chỉ nạp ${accepted.length} (tối đa ${maxCount})`);
    }

    for (const file of accepted) {
      // Object URL thay vì base64, để không giữ thêm một bản ảnh dạng chuỗi trong bộ nhớ.
      const url = URL.createObjectURL(file);
      void this.load(url, file.name).finally(() => URL.revokeObjectURL(url));
    }
  }

  /** Trả về false và dispose texture nếu cây đã đầy hoặc scene đã bị hủy. */
  addTexture(texture: THREE.Texture): boolean {
    if (this.disposed || this.count() >= this.ctx.config.photos.maxCount) {
      texture.dispose();
      return false;
    }

    let width = PHOTO_SIZE;
    let height = PHOTO_SIZE;
    if (texture.image) {
      const aspect = texture.image.width / texture.image.height;
      if (aspect > 1) height = width / aspect;
      else width = height * aspect;
    }

    const frame = new THREE.Mesh(this.frameGeometry, this.frameMaterial);
    frame.scale.set(width / PHOTO_SIZE, height / PHOTO_SIZE, 1);

    const plane = new THREE.Mesh(
      new THREE.PlaneGeometry(width, height),
      new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }),
    );
    plane.position.z = 0.04;

    const holder = new THREE.Group();
    holder.add(frame, plane);
    holder.scale.setScalar(0.8);
    this.group.add(holder);

    const particle = new Particle(holder, 'PHOTO', this.ctx.config);
    this.ctx.particles.push(particle);
    this.photos.push({ particle, plane, texture });

    this.queueLayout();
    return true;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    for (const { plane, texture } of this.photos) {
      plane.geometry.dispose();
      plane.material.dispose();
      texture.dispose();
    }
    this.frameGeometry.dispose();
    this.frameMaterial.dispose();
    this.group.removeFromParent();
  }

  /** Luôn resolve, kể cả khi lỗi, để nơi gọi chờ được "đã thử hết". */
  private load(url: string, label: string): Promise<void> {
    return new Promise((resolve) => {
      this.loader.load(
        url,
        (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace;
          this.addTexture(texture);
          resolve();
        },
        undefined,
        () => {
          if (!this.disposed) console.warn(`[tree] Không nạp được ảnh: ${label}`);
          resolve();
        },
      );
    });
  }

  /** Gộp các lần thêm ảnh liên tiếp thành một lần xếp lại, tránh O(n²). */
  private queueLayout(): void {
    if (this.layoutQueued) return;
    this.layoutQueued = true;
    queueMicrotask(() => {
      this.layoutQueued = false;
      const { particles, photos } = this.ctx.config;
      const positions = computePhotoPositions(this.count(), { ...particles, loops: photos.loops });
      this.photos.forEach(({ particle }, i) => {
        const { x, y, z } = positions[i];
        particle.posTree.set(x, y, z);
      });
    });
  }
}

/** Thiếu manifest là chuyện bình thường, nên mọi lỗi đều im lặng và trả về danh sách rỗng. */
async function readManifest(url: string): Promise<string[]> {
  try {
    const response = await fetch(url, { cache: 'no-cache' });
    return response.ok ? parseManifest(await response.json()) : [];
  } catch {
    return [];
  }
}
