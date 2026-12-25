import * as THREE from 'three';
import { parseManifest } from '../core/manifest';
import { cycleIndex } from '../core/cycle';
import { computePhotoPositions } from '../core/photoLayout';
import { selectUploadFiles } from '../core/uploads';
import type { SceneContext } from './context';
import { Particle } from './particle';
import { createPlaceholderTexture } from './utils';

const PHOTO_SIZE = 1.2;

/** Samples stand in until the user uploads a photo. */
type Source = 'sample' | 'project' | 'upload';

interface Photo {
  particle: Particle;
  plane: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  texture: THREE.Texture;
  source: Source;
}

export class PhotoManager {
  private readonly group = new THREE.Group();
  private readonly loader = new THREE.TextureLoader();
  private readonly frameGeometry = new THREE.BoxGeometry(1.4, 1.4, 0.05);
  private readonly frameMaterial: THREE.MeshStandardMaterial;
  private photos: Photo[] = [];
  private hasUploads = false;
  private layoutQueued = false;
  private disposed = false;

  constructor(
    private readonly ctx: SceneContext,
    /** Called after uploads replace the samples, one of which may have been on screen. */
    private readonly onSamplesReplaced: () => void = () => {},
  ) {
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

  pickRandom(): THREE.Object3D | null {
    if (!this.photos.length) return null;
    return this.photos[Math.floor(Math.random() * this.photos.length)].particle.mesh;
  }

  /** The next or previous photo, or a random one when `current` is not a photo. */
  pickAdjacent(current: THREE.Object3D | null, step: -1 | 1): THREE.Object3D | null {
    const index = this.photos.findIndex(({ particle }) => particle.mesh === current);
    if (index < 0) return this.pickRandom();
    return this.photos[cycleIndex(index, step, this.photos.length)].particle.mesh;
  }

  async loadInitialPhotos(): Promise<void> {
    const { preload, photos } = this.ctx.config;
    const base = import.meta.env.BASE_URL;

    const names = await readManifest(base + preload.manifest);
    if (this.disposed) return;

    const urls = names.length ? names.map((name) => `${base}images/${name}`) : preload.fallbackImages;
    const source = names.length ? 'project' : 'sample';
    await Promise.all(urls.map((url) => this.load(url, url, source)));

    if (this.disposed || this.hasUploads || this.count() > 0) return;
    console.info('[tree] Không nạp được ảnh nào, dùng ảnh giữ chỗ. Đặt ảnh vào public/images/ và liệt kê trong manifest.json để thay.');
    for (let i = 0; i < photos.placeholderCount; i++) this.addTexture(createPlaceholderTexture(i), 'sample');
  }

  addFiles(files: readonly File[]): void {
    const { maxCount } = this.ctx.config.photos;
    const room = maxCount - this.photos.filter(({ source }) => source !== 'sample').length;
    const images = selectUploadFiles(files, Infinity);
    const accepted = selectUploadFiles(images, room);
    if (accepted.length < images.length) {
      console.warn(`[tree] Đã chọn ${images.length} ảnh, chỉ nạp ${accepted.length} (tối đa ${maxCount})`);
    }

    for (const file of accepted) {
      // Object URLs avoid keeping a base64 copy in memory
      const url = URL.createObjectURL(file);
      void this.load(url, file.name, 'upload').finally(() => URL.revokeObjectURL(url));
    }
  }

  /** Returns false and disposes the texture when it is no longer wanted. */
  addTexture(texture: THREE.Texture, source: Source = 'project'): boolean {
    const replaced = source === 'upload' && !this.disposed && this.removeSamples();
    const full = this.count() >= this.ctx.config.photos.maxCount;
    if (this.disposed || full || (source === 'sample' && this.hasUploads)) {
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
    this.photos.push({ particle, plane, texture, source });

    this.queueLayout();
    if (replaced) this.onSamplesReplaced();
    return true;
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.photos.forEach(releasePhoto);
    this.frameGeometry.dispose();
    this.frameMaterial.dispose();
    this.group.removeFromParent();
  }

  /** Returns whether there were any. */
  private removeSamples(): boolean {
    this.hasUploads = true;
    const samples = this.photos.filter(({ source }) => source === 'sample');
    if (!samples.length) return false;

    this.photos = this.photos.filter(({ source }) => source !== 'sample');
    const { particles } = this.ctx;
    for (const photo of samples) {
      particles.splice(particles.indexOf(photo.particle), 1);
      photo.particle.mesh.removeFromParent();
      releasePhoto(photo);
    }
    return true;
  }

  /** Always resolves, even on failure. */
  private load(url: string, label: string, source: Source): Promise<void> {
    return new Promise((resolve) => {
      this.loader.load(
        url,
        (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace;
          this.addTexture(texture, source);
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

  /** Batches layout so adding many photos is not O(n²). */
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

function releasePhoto({ plane, texture }: Photo): void {
  plane.geometry.dispose();
  plane.material.dispose();
  texture.dispose();
}

/** A missing manifest is normal, so errors stay silent. */
async function readManifest(url: string): Promise<string[]> {
  try {
    const response = await fetch(url, { cache: 'no-cache' });
    return response.ok ? parseManifest(await response.json()) : [];
  } catch {
    return [];
  }
}
