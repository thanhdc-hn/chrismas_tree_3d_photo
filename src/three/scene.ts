/** Dựng sân khấu: renderer, camera, đèn, environment map, OrbitControls và Bloom. */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { AppState, ResolvedConfig } from '../types';

export interface Stage {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  mainGroup: THREE.Group;
  renderer: THREE.WebGLRenderer;
  composer: EffectComposer;
  /** `composer.dispose()` không dispose các pass, nên phải giữ lại để tự giải phóng. */
  bloomPass: UnrealBloomPass;
  controls: OrbitControls;
  environment: THREE.WebGLRenderTarget;
}

export function createStage(container: HTMLElement, config: ResolvedConfig, appState: AppState): Stage {
  const width = window.innerWidth;
  const height = window.innerHeight;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(config.colors.bg);
  scene.fog = new THREE.FogExp2(config.colors.fog, 0.015);

  const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 1000);
  camera.position.set(0, 2, config.camera.z);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setSize(width, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, config.render.pixelRatio));
  renderer.toneMapping = THREE.ReinhardToneMapping;
  renderer.toneMappingExposure = 2.2;
  container.appendChild(renderer.domElement);

  const mainGroup = new THREE.Group();
  scene.add(mainGroup);

  const environment = createEnvironment(renderer);
  scene.environment = environment.texture;

  addLights(scene, mainGroup);

  const controls = createControls(camera, renderer.domElement, config, appState);

  // Bloom giữ ở mọi mức chất lượng vì là sắc thái chính của cảnh; mức thấp tiết kiệm bằng
  // pixelRatio và số hạt.
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.5, 0.4, 0.65);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(bloomPass);

  return { scene, camera, mainGroup, renderer, composer, bloomPass, controls, environment };
}

export function resizeStage({ camera, renderer, composer }: Stage): void {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
  composer.setSize(width, height);
}

function createEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const target = pmrem.fromScene(room, 0.04);
  room.dispose();
  pmrem.dispose();
  return target;
}

function addLights(scene: THREE.Scene, mainGroup: THREE.Group): void {
  scene.add(new THREE.AmbientLight(0xffffff, 0.6));

  const innerLight = new THREE.PointLight(0xffaa00, 2, 20);
  innerLight.position.set(0, 5, 0);
  mainGroup.add(innerLight);

  const spotGold = new THREE.SpotLight(0xffcc66, 1200);
  spotGold.position.set(30, 40, 40);
  spotGold.angle = 0.5;
  spotGold.penumbra = 0.5;
  scene.add(spotGold);

  // Đèn nền xanh tạo cảm giác ánh trăng
  const spotBlue = new THREE.SpotLight(0x6688ff, 800);
  spotBlue.position.set(-30, 20, -30);
  scene.add(spotBlue);

  const fill = new THREE.DirectionalLight(0xffeebb, 0.8);
  fill.position.set(0, 0, 50);
  scene.add(fill);
}

function createControls(
  camera: THREE.PerspectiveCamera,
  element: HTMLElement,
  config: ResolvedConfig,
  appState: AppState,
): OrbitControls {
  const controls = new OrbitControls(camera, element);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.enablePan = false;
  controls.minDistance = config.camera.minDistance;
  controls.maxDistance = config.camera.maxDistance;
  controls.target.set(0, 2, 0);

  // Tạm dừng tự xoay khi kéo, để hai chuyển động không chồng lên nhau gây chóng mặt.
  controls.addEventListener('start', () => {
    appState.userControllingCamera = true;
  });
  controls.addEventListener('end', () => {
    appState.userControllingCamera = false;
  });

  controls.update();
  return controls;
}
