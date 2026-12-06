import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BONE_IDX,
  MORPH_TARGET_NAMES,
  type AvatarState,
  type CameraPreset,
  type InspectorStats,
  type PoseName,
  type RigData,
} from '../types/avatar';
import { clamp, computeBodyProportions, drawRoundedRectPath } from '../utils/math';
import { evaluateAvatarAnimationClip } from './animations';
import { buildMergedNecklaceGeometries, buildMergedShoesGeometry } from './builders/accessoriesBuilder';
import { buildMergedBodySkinGeometry, buildMergedInnerShirtGeometry } from './builders/bodyBuilder';
import { buildMergedJacketGeometry, buildMergedPantsGeometry } from './builders/clothingBuilder';
import { buildMergedHairGeometry } from './builders/hairBuilder';
import { createSculptedHeadWithMorphs } from './builders/headBuilder';
import { disposeObjectTree, mergeSkinnedGeometries } from './geometryUtils';
import { buildRiggedGLBArrayBuffer } from './glbExporter';
import { getLightingPresetConfig, type LightingPresetConfig } from './lightingPresets';
import { PBR_SPECS } from './pbrSpecs';
import { createHumanoidSkeleton, getPoseTargets } from './skeleton';
import { AvatarTextureSet } from './textures';

declare global {
  interface Window {
    __buildAvatarGLB?: () => Promise<ArrayBuffer>;
    __inspectAvatarMaterials?: () => Array<{
      mesh: string;
      material: string;
      type: string;
      hasMap: boolean;
      hasBumpMap: boolean;
      hasRoughnessMap: boolean;
      roughness: number;
      metalness: number;
    }>;
  }
}

interface CameraControlState {
  theta: number;
  phi: number;
  radius: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  goalTheta: number;
  goalPhi: number;
  goalRadius: number;
  goalTargetX: number;
  goalTargetY: number;
  goalTargetZ: number;
  isDragging: boolean;
  dragMode: 'orbit' | 'pan';
  lastX: number;
  lastY: number;
  pinchStartDist: number;
  pinchStartRadius: number;
  pinchMidX: number;
  pinchMidY: number;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return false;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '')
      : String(gl.getParameter(gl.RENDERER) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
  } catch {
    return false;
  }
}

export interface AvatarStudioEngineOptions {
  container: HTMLElement;
  initialState: AvatarState;
  onStatsChange?: (stats: InspectorStats) => void;
}

export class AvatarStudioEngine {
  private readonly container: HTMLElement;
  private readonly onStatsChange?: (stats: InspectorStats) => void;
  private readonly isSoftwareGl: boolean;

  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly pmremGenerator: THREE.PMREMGenerator;
  private readonly envRT: THREE.WebGLRenderTarget;
  private readonly studioGroup: THREE.Group;
  private readonly avatarRoot: THREE.Group;
  private readonly rulerGroup: THREE.Group;
  private readonly textures: AvatarTextureSet;

  // Dynamic studio lighting rig & stage materials (smoothly interpolated across presets)
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly keyLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly floorMat: THREE.MeshStandardMaterial;
  private readonly ringMat: THREE.MeshBasicMaterial;
  private readonly contactShadowMat: THREE.MeshBasicMaterial;
  private readonly contactShadowTex: THREE.CanvasTexture;
  private studioGrid: THREE.GridHelper;
  private targetLighting: LightingPresetConfig;

  private skeletonHelper: THREE.SkeletonHelper | null = null;
  private currentRig: RigData | null = null;
  private state: AvatarState;

  private readonly camControl: CameraControlState = {
    theta: 0.24,
    phi: 1.44,
    radius: 3.12,
    targetX: 0,
    targetY: 0.84,
    targetZ: 0,
    goalTheta: 0.24,
    goalPhi: 1.44,
    goalRadius: 3.12,
    goalTargetX: 0,
    goalTargetY: 0.84,
    goalTargetZ: 0,
    isDragging: false,
    dragMode: 'orbit',
    lastX: 0,
    lastY: 0,
    pinchStartDist: 0,
    pinchStartRadius: 3.12,
    pinchMidX: 0,
    pinchMidY: 0,
  };

  // Pre-allocated scratch math objects for zero-GC animation & lighting transition loop
  private readonly tmpHipGoal = new THREE.Vector3();
  private readonly tmpEuler = new THREE.Euler();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpColor = new THREE.Color();
  private readonly tmpLightPos = new THREE.Vector3();

  private disposed = false;
  private rafId: number | null = null;
  private paceTimerId: number | null = null;
  private lastTickTime = performance.now();
  private elapsedSeconds = 0;
  private clipElapsed = 0;

  private resizeObserver: ResizeObserver | null = null;
  private readonly cleanupListeners: Array<() => void> = [];

  constructor(options: AvatarStudioEngineOptions) {
    this.container = options.container;
    this.onStatsChange = options.onStatsChange;
    this.state = {
      ...options.initialState,
      morphs: { ...options.initialState.morphs },
      exportClips: [...options.initialState.exportClips],
    };
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(this.container.clientWidth, 1);
    const height = Math.max(this.container.clientHeight, 1);

    this.targetLighting = getLightingPresetConfig(this.state.lightingPreset);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(this.targetLighting.backgroundHex);
    this.scene.fog = new THREE.FogExp2(
      this.targetLighting.fogHex,
      this.targetLighting.fogDensity
    );

    this.camera = new THREE.PerspectiveCamera(35, width / height, 0.04, 50);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.targetLighting.exposure;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    this.container.replaceChildren(this.renderer.domElement);

    // Subtle studio PMREM environment for realistic metallic hardware & dog-tags
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = this.pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = this.targetLighting.envIntensity;

    // 3-point soft studio lighting calibrated for PBR sheen, bump relief, and specular contrast
    this.hemiLight = new THREE.HemisphereLight(
      this.targetLighting.hemi.skyHex,
      this.targetLighting.hemi.groundHex,
      this.targetLighting.hemi.intensity
    );
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(
      this.targetLighting.key.colorHex,
      this.targetLighting.key.intensity
    );
    this.keyLight.position.set(...this.targetLighting.key.position);
    if (!this.isSoftwareGl) {
      this.keyLight.castShadow = true;
      this.keyLight.shadow.mapSize.width = 1024;
      this.keyLight.shadow.mapSize.height = 1024;
      this.keyLight.shadow.camera.near = 0.5;
      this.keyLight.shadow.camera.far = 10;
      this.keyLight.shadow.camera.left = -1.5;
      this.keyLight.shadow.camera.right = 1.5;
      this.keyLight.shadow.camera.top = 2.4;
      this.keyLight.shadow.camera.bottom = -0.5;
      this.keyLight.shadow.bias = -0.0005;
      this.keyLight.shadow.normalBias = 0.008;
    }
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(
      this.targetLighting.fill.colorHex,
      this.targetLighting.fill.intensity
    );
    this.fillLight.position.set(...this.targetLighting.fill.position);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight(
      this.targetLighting.rim.colorHex,
      this.targetLighting.rim.intensity
    );
    this.rimLight.position.set(...this.targetLighting.rim.position);
    this.scene.add(this.rimLight);

    // Studio Podium, Soft Radial Contact Shadow & Grid
    this.studioGroup = new THREE.Group();
    this.floorMat = new THREE.MeshStandardMaterial({
      color: this.targetLighting.floorHex,
      roughness: 0.88,
      metalness: 0.06,
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(2.8, 56), this.floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.studioGroup.add(floor);

    this.ringMat = new THREE.MeshBasicMaterial({
      color: this.targetLighting.ringHex,
      transparent: true,
      opacity: this.targetLighting.ringOpacity,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.485, 64), this.ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.002;
    this.studioGroup.add(ring);

    // Procedural dual-foot soft contact shadow grounding the avatar on both GPU and software WebGL
    this.contactShadowTex = this.createGroundContactShadowTexture();
    this.contactShadowMat = new THREE.MeshBasicMaterial({
      map: this.contactShadowTex,
      transparent: true,
      opacity: this.targetLighting.contactShadowOpacity,
      depthWrite: false,
    });
    const contactShadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.62),
      this.contactShadowMat
    );
    contactShadowDisc.rotation.x = -Math.PI / 2;
    contactShadowDisc.position.set(0, 0.0035, 0.02);
    this.studioGroup.add(contactShadowDisc);

    this.studioGrid = new THREE.GridHelper(
      5,
      20,
      this.targetLighting.gridColorHex,
      this.targetLighting.gridColorHex
    );
    this.studioGrid.position.y = 0.001;
    this.studioGroup.add(this.studioGrid);
    this.scene.add(this.studioGroup);

    this.avatarRoot = new THREE.Group();
    this.scene.add(this.avatarRoot);

    this.rulerGroup = new THREE.Group();
    this.scene.add(this.rulerGroup);

    const maxAniso = this.isSoftwareGl ? 1 : this.renderer.capabilities.getMaxAnisotropy();
    this.textures = new AvatarTextureSet(maxAniso);
    this.textures.redrawAll(this.state);

    this.rebuildAvatar();
    this.updateRuler();
    this.bindInputAndResize();

    window.__buildAvatarGLB = () => this.exportGLB();
    window.__inspectAvatarMaterials = () => {
      if (!this.currentRig) return [];
      return this.currentRig.skinnedMeshes.map((mesh) => {
        const mat = (Array.isArray(mesh.material)
          ? mesh.material[0]
          : mesh.material) as THREE.MeshStandardMaterial;
        return {
          mesh: mesh.name,
          material: mat.name,
          type: mat.type,
          hasMap: Boolean(mat.map),
          hasBumpMap: Boolean(mat.bumpMap),
          hasRoughnessMap: Boolean(mat.roughnessMap),
          roughness: mat.roughness,
          metalness: mat.metalness,
        };
      });
    };

    if (width / height < 0.85) {
      this.camControl.radius = 3.55;
      this.camControl.goalRadius = 3.55;
      this.camControl.targetY = 0.82;
      this.camControl.goalTargetY = 0.82;
    }

    this.lastTickTime = performance.now();
    this.renderFrame();
    this.scheduleNextTick();
  }

  public syncState(nextState: AvatarState): void {
    if (this.disposed) return;
    const prev = this.state;
    this.state = {
      ...nextState,
      morphs: { ...nextState.morphs },
      exportClips: [...nextState.exportClips],
    };
    if (prev.activeClip !== nextState.activeClip) {
      this.clipElapsed = 0;
    }

    const prevHasJacket = prev.jacketStyle !== 'none';
    const nextHasJacket = nextState.jacketStyle !== 'none';

    const skinChanged =
      prev.skinColor !== nextState.skinColor ||
      prev.faceImage !== nextState.faceImage ||
      prev.photoScale !== nextState.photoScale ||
      prev.photoOffsetY !== nextState.photoOffsetY ||
      prev.photoOpacity !== nextState.photoOpacity;

    if (skinChanged) {
      this.textures.redrawFaceTexture(this.state);
      if (prev.skinColor !== nextState.skinColor) {
        this.textures.redrawBodySkinTexture(this.state);
        this.textures.redrawFingernailTexture(this.state);
      }
    } else if (prevHasJacket !== nextHasJacket) {
      // Neck under-collar shadow adapts when putting on or removing the trucker jacket
      this.textures.redrawBodySkinTexture(this.state);
    }

    if (
      prev.shirtStyle !== nextState.shirtStyle ||
      prevHasJacket !== nextHasJacket ||
      prev.jacketOpen !== nextState.jacketOpen ||
      prev.showNecklace !== nextState.showNecklace
    ) {
      this.textures.redrawShirtTexture(this.state);
    }
    if (prev.jacketStyle !== nextState.jacketStyle || prev.jacketOpen !== nextState.jacketOpen) {
      this.textures.redrawJacketTexture(this.state);
    }
    if (prev.pantsStyle !== nextState.pantsStyle) {
      this.textures.redrawPantsTexture(this.state);
    }
    if (prev.shoeStyle !== nextState.shoeStyle) {
      this.textures.redrawShoeTextures(this.state);
    }
    if (prev.dogTagImage !== nextState.dogTagImage) {
      this.textures.redrawDogTagTextures(this.state);
    }

    if (prev.lightingPreset !== nextState.lightingPreset) {
      this.targetLighting = getLightingPresetConfig(nextState.lightingPreset);
      this.rebuildStudioGrid(this.targetLighting.gridColorHex);
    }

    const needsRebuild =
      prev.heightCm !== nextState.heightCm ||
      prev.weightKg !== nextState.weightKg ||
      prev.hairVolume !== nextState.hairVolume ||
      prevHasJacket !== nextHasJacket ||
      prev.jacketOpen !== nextState.jacketOpen ||
      prev.pantsStyle !== nextState.pantsStyle ||
      prev.shoeStyle !== nextState.shoeStyle ||
      prev.showNecklace !== nextState.showNecklace;

    if (needsRebuild) {
      this.rebuildAvatar();
    }

    if (prev.showRuler !== nextState.showRuler || prev.heightCm !== nextState.heightCm) {
      this.updateRuler();
    }

    if (prev.showSkeleton !== nextState.showSkeleton && this.skeletonHelper) {
      this.skeletonHelper.visible = nextState.showSkeleton;
    }

    this.applyMorphWeights();
  }

  public setCameraPreset(preset: CameraPreset): void {
    const hRatio = this.state.heightCm / 172;
    const isSit = this.state.pose === 'sit' || this.state.activeClip === 'Sit_Idle';
    const sitDrop = isSit ? 0.37 * hRatio : 0;
    this.camControl.goalTargetX = 0;
    this.camControl.goalTargetZ = 0;

    const isPortrait = this.camera.aspect < 0.85;
    if (preset === 'full') {
      this.camControl.goalTheta = 0.24;
      this.camControl.goalPhi = 1.44;
      this.camControl.goalRadius = (isPortrait ? 3.55 : 3.12) * hRatio;
      this.camControl.goalTargetY = (isPortrait ? 0.82 : 0.84) * hRatio - sitDrop * 0.35;
    } else if (preset === 'face') {
      this.camControl.goalTheta = 0.14;
      this.camControl.goalPhi = 1.48;
      this.camControl.goalRadius = 0.64;
      this.camControl.goalTargetY = 1.56 * hRatio - sitDrop;
    } else if (preset === 'necklace') {
      this.camControl.goalTheta = 0.08;
      this.camControl.goalPhi = 1.42;
      this.camControl.goalRadius = 0.56;
      this.camControl.goalTargetY = 1.24 * hRatio - sitDrop;
    } else if (preset === 'shoes') {
      this.camControl.goalTheta = 0.46;
      this.camControl.goalPhi = 1.34;
      this.camControl.goalRadius = 0.68;
      this.camControl.goalTargetY = 0.072 * hRatio;
    } else if (preset === 'side') {
      this.camControl.goalTheta = Math.PI * 0.48;
      this.camControl.goalPhi = 1.44;
      this.camControl.goalRadius = 2.45 * hRatio;
      this.camControl.goalTargetY = 0.92 * hRatio - sitDrop * 0.35;
    } else if (preset === 'back') {
      this.camControl.goalTheta = Math.PI;
      this.camControl.goalPhi = 1.42;
      this.camControl.goalRadius = 2.5 * hRatio;
      this.camControl.goalTargetY = 0.94 * hRatio - sitDrop * 0.35;
    }
  }

  public async exportGLB(): Promise<ArrayBuffer> {
    if (!this.currentRig) {
      throw new Error('Avatar rig is not initialized yet.');
    }
    return buildRiggedGLBArrayBuffer(this.currentRig, this.state);
  }

  public dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.paceTimerId !== null) {
      window.clearTimeout(this.paceTimerId);
      this.paceTimerId = null;
    }
    for (const cleanup of this.cleanupListeners) {
      cleanup();
    }
    this.cleanupListeners.length = 0;
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
    if (window.__buildAvatarGLB) {
      delete window.__buildAvatarGLB;
    }
    if (window.__inspectAvatarMaterials) {
      delete window.__inspectAvatarMaterials;
    }

    if (this.skeletonHelper) {
      this.scene.remove(this.skeletonHelper);
      this.skeletonHelper.geometry.dispose();
      const mat = this.skeletonHelper.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat.dispose();
      this.skeletonHelper = null;
    }

    disposeObjectTree(this.avatarRoot);
    disposeObjectTree(this.rulerGroup);
    disposeObjectTree(this.studioGroup);
    this.contactShadowTex.dispose();
    this.textures.dispose();
    this.envRT.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  private createGroundContactShadowTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 256, 256);

      // Soft ambient ground shadow pool beneath body stance
      const bodyAo = ctx.createRadialGradient(128, 126, 12, 128, 126, 114);
      bodyAo.addColorStop(0, 'rgba(6, 10, 18, 0.44)');
      bodyAo.addColorStop(0.52, 'rgba(6, 10, 18, 0.22)');
      bodyAo.addColorStop(0.84, 'rgba(6, 10, 18, 0.05)');
      bodyAo.addColorStop(1, 'rgba(6, 10, 18, 0)');
      ctx.fillStyle = bodyAo;
      ctx.fillRect(0, 0, 256, 256);

      // Tighter darker contact pockets directly under left & right shoe soles
      [-34, 34].forEach((ox) => {
        const footAo = ctx.createRadialGradient(128 + ox, 134, 4, 128 + ox, 134, 46);
        footAo.addColorStop(0, 'rgba(2, 5, 10, 0.72)');
        footAo.addColorStop(0.55, 'rgba(4, 8, 14, 0.34)');
        footAo.addColorStop(1, 'rgba(4, 8, 14, 0)');
        ctx.fillStyle = footAo;
        ctx.save();
        ctx.translate(128 + ox, 134);
        ctx.scale(0.68, 1.15);
        ctx.beginPath();
        ctx.arc(0, 0, 44, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private rebuildStudioGrid(gridHex: number): void {
    this.studioGroup.remove(this.studioGrid);
    this.studioGrid.geometry.dispose();
    const mat = this.studioGrid.material;
    if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
    else mat.dispose();

    this.studioGrid = new THREE.GridHelper(5, 20, gridHex, gridHex);
    this.studioGrid.position.y = 0.001;
    this.studioGroup.add(this.studioGrid);
  }

  private stepLightingTransition(dt: number): void {
    const cfg = this.targetLighting;
    const k = this.isSoftwareGl ? 0.92 : 1 - Math.exp(-8 * dt);

    if (this.scene.background instanceof THREE.Color) {
      this.tmpColor.setHex(cfg.backgroundHex);
      this.scene.background.lerp(this.tmpColor, k);
    }
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.tmpColor.setHex(cfg.fogHex);
      this.scene.fog.color.lerp(this.tmpColor, k);
      this.scene.fog.density += (cfg.fogDensity - this.scene.fog.density) * k;
    }

    this.tmpColor.setHex(cfg.floorHex);
    this.floorMat.color.lerp(this.tmpColor, k);
    this.tmpColor.setHex(cfg.ringHex);
    this.ringMat.color.lerp(this.tmpColor, k);
    this.ringMat.opacity += (cfg.ringOpacity - this.ringMat.opacity) * k;
    this.contactShadowMat.opacity +=
      (cfg.contactShadowOpacity - this.contactShadowMat.opacity) * k;

    this.renderer.toneMappingExposure +=
      (cfg.exposure - this.renderer.toneMappingExposure) * k;
    this.scene.environmentIntensity +=
      (cfg.envIntensity - this.scene.environmentIntensity) * k;

    this.tmpColor.setHex(cfg.hemi.skyHex);
    this.hemiLight.color.lerp(this.tmpColor, k);
    this.tmpColor.setHex(cfg.hemi.groundHex);
    this.hemiLight.groundColor.lerp(this.tmpColor, k);
    this.hemiLight.intensity += (cfg.hemi.intensity - this.hemiLight.intensity) * k;

    const lerpDir = (
      light: THREE.DirectionalLight,
      spec: LightingPresetConfig['key']
    ) => {
      this.tmpColor.setHex(spec.colorHex);
      light.color.lerp(this.tmpColor, k);
      light.intensity += (spec.intensity - light.intensity) * k;
      this.tmpLightPos.set(spec.position[0], spec.position[1], spec.position[2]);
      light.position.lerp(this.tmpLightPos, k);
    };

    lerpDir(this.keyLight, cfg.key);
    lerpDir(this.fillLight, cfg.fill);
    lerpDir(this.rimLight, cfg.rim);
  }

  private rebuildAvatar(): void {
    if (this.skeletonHelper) {
      this.scene.remove(this.skeletonHelper);
      this.skeletonHelper.geometry.dispose();
      const mat = this.skeletonHelper.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat.dispose();
      this.skeletonHelper = null;
    }
    disposeObjectTree(this.avatarRoot);

    const { hRatio, wFactor, headSlimFactor } = computeBodyProportions(
      this.state.heightCm,
      this.state.weightKg
    );

    const rig = createHumanoidSkeleton(hRatio, wFactor);
    const bindPositions = rig.bones.map((b) => b.position.clone());
    this.avatarRoot.add(rig.bones[0]);
    this.avatarRoot.updateMatrixWorld(true);

    const headCenter = new THREE.Vector3(0, 1.572 * hRatio, 0.01);
    const hasJacket = this.state.jacketStyle !== 'none';
    const skinnedMeshes: THREE.SkinnedMesh[] = [];

    const addSkinnedPart = (
      name: string,
      geo: THREE.BufferGeometry | null,
      mat: THREE.MeshStandardMaterial,
      isHead = false
    ): THREE.SkinnedMesh | null => {
      if (!geo) return null;
      if (isHead && geo.morphAttributes?.position) {
        const posMorphs = geo.morphAttributes.position;
        for (let i = 0; i < posMorphs.length; i++) {
          posMorphs[i].name = MORPH_TARGET_NAMES[i] || `Morph_${i}`;
        }
      }
      const mesh = new THREE.SkinnedMesh(geo, mat);
      mesh.name = name;
      mesh.castShadow = !this.isSoftwareGl;
      mesh.receiveShadow = !this.isSoftwareGl;
      mesh.frustumCulled = false;
      if (isHead) {
        mesh.updateMorphTargets();
      }
      this.avatarRoot.add(mesh);
      this.avatarRoot.updateMatrixWorld(true);
      mesh.bind(rig.skeleton, new THREE.Matrix4());
      skinnedMeshes.push(mesh);
      return mesh;
    };

    // 1. Sculpted Head + 5 Shape Keys (PBR skin with pores bump, regional roughness & peach-fuzz sheen)
    const headGeo = createSculptedHeadWithMorphs(headCenter, headSlimFactor);
    const faceSpec = PBR_SPECS.faceSkin;
    const headMat = new THREE.MeshPhysicalMaterial({
      name: 'Mat_FaceSkin',
      map: this.textures.skinTexture,
      bumpMap: this.textures.skinBumpTexture,
      bumpScale: faceSpec.bumpScale,
      roughnessMap: this.textures.skinRoughnessTexture,
      roughness: faceSpec.roughness,
      metalness: faceSpec.metalness,
      envMapIntensity: faceSpec.envMapIntensity,
      sheen: faceSpec.sheen,
      sheenRoughness: faceSpec.sheenRoughness,
      sheenColor: new THREE.Color(faceSpec.sheenColor ?? 0xffd2b8),
    });
    headMat.userData = { exportRoughness: faceSpec.exportRoughness };
    const headMesh = addSkinnedPart('Head_Sculpted', headGeo, headMat, true);

    // 2. Body Skin (Neck -> Shoulders -> Ears -> Arms/Wrists -> Sculpted Hands & Fingers) + 10 3D Fingernails
    const bodySkinResult = buildMergedBodySkinGeometry(
      rig,
      headCenter,
      hRatio,
      wFactor,
      headSlimFactor,
      hasJacket
    );
    const bodySpec = PBR_SPECS.bodySkin;
    const bodySkinMat = new THREE.MeshPhysicalMaterial({
      name: 'Mat_BodySkin',
      map: this.textures.bodySkinTexture,
      bumpMap: this.textures.bodySkinBumpTexture,
      bumpScale: bodySpec.bumpScale,
      roughness: bodySpec.roughness,
      metalness: bodySpec.metalness,
      envMapIntensity: bodySpec.envMapIntensity,
      sheen: bodySpec.sheen,
      sheenRoughness: bodySpec.sheenRoughness,
      sheenColor: new THREE.Color(bodySpec.sheenColor ?? 0xffd2b8),
    });
    bodySkinMat.userData = { exportRoughness: bodySpec.exportRoughness };
    addSkinnedPart('Body_Skin', bodySkinResult.skinGeo, bodySkinMat);

    const nailSpec = PBR_SPECS.fingernails;
    const nailMat = new THREE.MeshPhysicalMaterial({
      name: 'Mat_Fingernails',
      map: this.textures.fingernailTexture,
      roughness: nailSpec.roughness,
      metalness: nailSpec.metalness,
      envMapIntensity: nailSpec.envMapIntensity,
      clearcoat: nailSpec.clearcoat,
      clearcoatRoughness: nailSpec.clearcoatRoughness,
    });
    nailMat.userData = { exportRoughness: nailSpec.exportRoughness };
    addSkinnedPart('Body_Fingernails', bodySkinResult.nailsGeo, nailMat);

    // 3. Long Layered Hair (1 Merged Mesh with multi-layer strand bump, roughness & anisotropic sheen)
    const hairGeo = buildMergedHairGeometry(headCenter, this.state.hairVolume);
    const hairSpec = PBR_SPECS.hair;
    const hairMat = new THREE.MeshPhysicalMaterial({
      name: 'Mat_HairGondrong',
      map: this.textures.hairTexture,
      bumpMap: this.textures.hairBumpTexture,
      bumpScale: hairSpec.bumpScale,
      roughnessMap: this.textures.hairRoughnessTexture,
      roughness: hairSpec.roughness,
      metalness: hairSpec.metalness,
      envMapIntensity: hairSpec.envMapIntensity,
      sheen: hairSpec.sheen,
      sheenRoughness: hairSpec.sheenRoughness,
      sheenColor: new THREE.Color(hairSpec.sheenColor ?? 0x2b2420),
      side: THREE.DoubleSide,
    });
    hairMat.userData = { exportRoughness: hairSpec.exportRoughness };
    addSkinnedPart('Hair_Gondrong', hairGeo, hairMat);

    // 4. Inner Shirt & Collar (Cotton jersey micro-knit bump & soft fabric sheen)
    const shirtGeo = buildMergedInnerShirtGeometry(rig, hRatio, wFactor, hasJacket);
    const shirtSpec = PBR_SPECS.innerShirt;
    const shirtMat = new THREE.MeshPhysicalMaterial({
      name: 'Mat_InnerShirt',
      map: this.textures.shirtTexture,
      bumpMap: this.textures.cottonBumpTexture,
      bumpScale: shirtSpec.bumpScale,
      roughness: shirtSpec.roughness,
      metalness: shirtSpec.metalness,
      envMapIntensity: shirtSpec.envMapIntensity,
      sheen: shirtSpec.sheen,
      sheenRoughness: shirtSpec.sheenRoughness,
      sheenColor: new THREE.Color(shirtSpec.sheenColor ?? 0xdbe2ec),
      side: THREE.DoubleSide,
    });
    shirtMat.userData = { exportRoughness: shirtSpec.exportRoughness };
    addSkinnedPart('Inner_Shirt', shirtGeo, shirtMat);

    // 5. Optional Denim Trucker Jacket (Diagonal twill weave bump, roughness & cotton sheen)
    let jacketData: { jacketGeo: THREE.BufferGeometry | null; hardwareParts: THREE.BufferGeometry[] } = {
      jacketGeo: null,
      hardwareParts: [],
    };
    if (hasJacket) {
      jacketData = buildMergedJacketGeometry(rig, hRatio, wFactor, this.state.jacketOpen);
      const jacketSpec = PBR_SPECS.denimJacket;
      const jacketMat = new THREE.MeshPhysicalMaterial({
        name: 'Mat_JacketTrucker',
        map: this.textures.jacketTexture,
        bumpMap: this.textures.denimBumpTexture,
        bumpScale: jacketSpec.bumpScale,
        roughnessMap: this.textures.denimRoughnessTexture,
        roughness: jacketSpec.roughness,
        metalness: jacketSpec.metalness,
        envMapIntensity: jacketSpec.envMapIntensity,
        sheen: jacketSpec.sheen,
        sheenRoughness: jacketSpec.sheenRoughness,
        sheenColor: new THREE.Color(jacketSpec.sheenColor ?? 0x9fb2c7),
        side: THREE.DoubleSide,
      });
      jacketMat.userData = { exportRoughness: jacketSpec.exportRoughness };
      addSkinnedPart('Jacket_Trucker', jacketData.jacketGeo, jacketMat);
    }

    // 6. Selvedge Denim Pants, Cuffs & Leather Patch
    const pantsData = buildMergedPantsGeometry(rig, hRatio, wFactor);
    const pantsSpec = PBR_SPECS.denimPants;
    const pantsMat = new THREE.MeshPhysicalMaterial({
      name: 'Mat_PantsDenim',
      map: this.textures.pantsTexture,
      bumpMap: this.textures.denimBumpTexture,
      bumpScale: pantsSpec.bumpScale,
      roughnessMap: this.textures.denimRoughnessTexture,
      roughness: pantsSpec.roughness,
      metalness: pantsSpec.metalness,
      envMapIntensity: pantsSpec.envMapIntensity,
      sheen: pantsSpec.sheen,
      sheenRoughness: pantsSpec.sheenRoughness,
      sheenColor: new THREE.Color(pantsSpec.sheenColor ?? 0x94a3b8),
    });
    pantsMat.userData = { exportRoughness: pantsSpec.exportRoughness };
    addSkinnedPart('Pants_Denim', pantsData.jeansGeo, pantsMat);

    const cuffSpec = PBR_SPECS.denimCuff;
    const cuffMat = new THREE.MeshPhysicalMaterial({
      name: 'Mat_PantsCuff',
      color: 0xffffff,
      map: this.textures.pantsCuffTexture,
      bumpMap: this.textures.pantsCuffBumpTexture,
      bumpScale: cuffSpec.bumpScale,
      roughness: cuffSpec.roughness,
      metalness: cuffSpec.metalness,
      envMapIntensity: cuffSpec.envMapIntensity,
      sheen: cuffSpec.sheen,
      sheenRoughness: cuffSpec.sheenRoughness,
      sheenColor: new THREE.Color(cuffSpec.sheenColor ?? 0x9ca3af),
    });
    cuffMat.userData = { exportRoughness: cuffSpec.exportRoughness };
    addSkinnedPart('Pants_Cuff', pantsData.cuffGeo, cuffMat);

    const leatherSpec = PBR_SPECS.leatherPatch;
    addSkinnedPart(
      'Pants_LeatherPatch',
      pantsData.patchGeo,
      new THREE.MeshStandardMaterial({
        name: 'Mat_LeatherPatch',
        color: 0xffffff,
        map: this.textures.leatherPatchTexture,
        bumpMap: this.textures.leatherBumpTexture,
        bumpScale: leatherSpec.bumpScale,
        roughness: leatherSpec.roughness,
        metalness: leatherSpec.metalness,
        envMapIntensity: leatherSpec.envMapIntensity,
      })
    );
    addSkinnedPart(
      'Pants_SelvedgeRed',
      pantsData.selvedgeRedGeo,
      new THREE.MeshStandardMaterial({
        name: 'Mat_SelvedgeRed',
        color: 0xc81e24,
        bumpMap: this.textures.cottonBumpTexture,
        bumpScale: 0.0016,
        roughness: 0.84,
        metalness: 0.0,
        envMapIntensity: 0.34,
      })
    );

    // 7. Chuck 70 Shoes (Canvas Upper, Glossy Vulcanized Rubber Sole, Matte Cotton Laces) & Ethnic Socks
    const shoesData = buildMergedShoesGeometry(rig, hRatio, wFactor);
    const shoeUpperSpec = PBR_SPECS.shoeUpperCanvas;
    const shoeUpperMat = new THREE.MeshPhysicalMaterial({
      name: 'Mat_ShoesUpper',
      map: this.textures.shoeUpperTexture,
      bumpMap: this.textures.shoeUpperBumpTexture,
      bumpScale: shoeUpperSpec.bumpScale,
      roughnessMap: this.textures.shoeUpperRoughnessTexture,
      roughness: shoeUpperSpec.roughness,
      metalness: shoeUpperSpec.metalness,
      envMapIntensity: shoeUpperSpec.envMapIntensity,
      sheen: shoeUpperSpec.sheen,
      sheenRoughness: shoeUpperSpec.sheenRoughness,
      sheenColor: new THREE.Color(shoeUpperSpec.sheenColor ?? 0xe2ddd4),
    });
    shoeUpperMat.userData = { exportRoughness: shoeUpperSpec.exportRoughness };
    addSkinnedPart('Shoes_Upper', shoesData.upperGeo, shoeUpperMat);

    const shoeSoleSpec = PBR_SPECS.shoeRubberSole;
    const shoeSoleMat = new THREE.MeshPhysicalMaterial({
      name: 'Mat_ShoesSole',
      map: this.textures.shoeSoleTexture,
      bumpMap: this.textures.shoeSoleBumpTexture,
      bumpScale: shoeSoleSpec.bumpScale,
      roughnessMap: this.textures.shoeSoleRoughnessTexture,
      roughness: shoeSoleSpec.roughness,
      metalness: shoeSoleSpec.metalness,
      envMapIntensity: shoeSoleSpec.envMapIntensity,
      clearcoat: shoeSoleSpec.clearcoat,
      clearcoatRoughness: shoeSoleSpec.clearcoatRoughness,
    });
    shoeSoleMat.userData = { exportRoughness: shoeSoleSpec.exportRoughness };
    addSkinnedPart('Shoes_Sole', shoesData.soleGeo, shoeSoleMat);

    const laceSpec = PBR_SPECS.shoeLaces;
    addSkinnedPart(
      'Shoes_Laces',
      shoesData.laceGeo,
      new THREE.MeshStandardMaterial({
        name: 'Mat_ShoesLaces',
        color: 0xf1eadb,
        bumpMap: this.textures.cottonBumpTexture,
        bumpScale: laceSpec.bumpScale,
        roughness: laceSpec.roughness,
        metalness: laceSpec.metalness,
        envMapIntensity: laceSpec.envMapIntensity,
      })
    );

    const sockSpec = PBR_SPECS.socks;
    addSkinnedPart(
      'Socks_Ethnic',
      shoesData.sockGeo,
      new THREE.MeshStandardMaterial({
        name: 'Mat_SocksEthnic',
        map: this.textures.sockTexture,
        bumpMap: this.textures.cottonBumpTexture,
        bumpScale: sockSpec.bumpScale,
        roughness: sockSpec.roughness,
        metalness: sockSpec.metalness,
        envMapIntensity: sockSpec.envMapIntensity,
      })
    );

    // 8. Double Dog-Tag Necklace & Unified Metallic Hardware (Brushed Stainless Steel PBR)
    let necklaceData: {
      chainMetalParts: THREE.BufferGeometry[];
      silencerGeo: THREE.BufferGeometry | null;
      photoFaceGeo: THREE.BufferGeometry | null;
      textFaceGeo: THREE.BufferGeometry | null;
    } = {
      chainMetalParts: [],
      silencerGeo: null,
      photoFaceGeo: null,
      textFaceGeo: null,
    };

    const showVisibleNecklace = this.state.showNecklace && (!hasJacket || this.state.jacketOpen);
    if (showVisibleNecklace) {
      necklaceData = buildMergedNecklaceGeometries(hRatio, wFactor);
      addSkinnedPart(
        'Necklace_Silencer',
        necklaceData.silencerGeo,
        new THREE.MeshStandardMaterial({
          name: 'Mat_NecklaceSilencer',
          color: 0x16181c,
          bumpMap: this.textures.leatherBumpTexture,
          bumpScale: 0.0008,
          roughness: 0.78,
          metalness: 0.02,
          envMapIntensity: 0.45,
        })
      );
      const tagPhotoSpec = PBR_SPECS.dogTagPhoto;
      addSkinnedPart(
        'Necklace_TagPhoto',
        necklaceData.photoFaceGeo,
        new THREE.MeshStandardMaterial({
          name: 'Mat_DogTagPhoto',
          map: this.textures.dogTagPhotoTexture,
          bumpMap: this.textures.metalBumpTexture,
          bumpScale: tagPhotoSpec.bumpScale,
          roughness: tagPhotoSpec.roughness,
          metalness: tagPhotoSpec.metalness,
          envMapIntensity: tagPhotoSpec.envMapIntensity,
        })
      );
      const tagTextSpec = PBR_SPECS.dogTagText;
      addSkinnedPart(
        'Necklace_TagText',
        necklaceData.textFaceGeo,
        new THREE.MeshStandardMaterial({
          name: 'Mat_DogTagText',
          map: this.textures.dogTagTextTexture,
          bumpMap: this.textures.metalBumpTexture,
          bumpScale: tagTextSpec.bumpScale,
          roughness: tagTextSpec.roughness,
          metalness: tagTextSpec.metalness,
          envMapIntensity: tagTextSpec.envMapIntensity,
        })
      );
    }

    const combinedHardware = [
      ...jacketData.hardwareParts,
      ...pantsData.hardwareParts,
      ...shoesData.hardwareParts,
      ...necklaceData.chainMetalParts,
    ];
    if (combinedHardware.length > 0) {
      const hardwareGeo = mergeSkinnedGeometries(combinedHardware);
      const metalSpec = PBR_SPECS.hardwareMetal;
      addSkinnedPart(
        'Hardware_Metal',
        hardwareGeo,
        new THREE.MeshStandardMaterial({
          name: 'Mat_HardwareMetal',
          color: 0xd0d7de,
          bumpMap: this.textures.metalBumpTexture,
          bumpScale: metalSpec.bumpScale,
          roughness: metalSpec.roughness,
          metalness: metalSpec.metalness,
          envMapIntensity: metalSpec.envMapIntensity,
        })
      );
    }

    this.currentRig = {
      bones: rig.bones,
      boneDefs: rig.boneDefs,
      boneInverses: rig.boneInverses,
      skeleton: rig.skeleton,
      bindPositions,
      aPoseRad: rig.aPoseRad,
      skinnedMeshes,
      headMesh,
      hRatio,
    };

    this.skeletonHelper = new THREE.SkeletonHelper(rig.bones[0]);
    this.skeletonHelper.visible = this.state.showSkeleton;
    this.scene.add(this.skeletonHelper);

    this.onStatsChange?.({
      meshes: skinnedMeshes.length,
      bones: rig.bones.length,
      morphs: MORPH_TARGET_NAMES.length,
    });

    this.applyPoseImmediately(this.state.pose);
    this.applyMorphWeights();
  }

  private applyPoseImmediately(poseName: PoseName): void {
    if (!this.currentRig) return;
    const { bones, bindPositions, hRatio } = this.currentRig;
    const target = getPoseTargets(poseName, hRatio);
    for (let i = 0; i < bones.length; i++) {
      bones[i].position.copy(bindPositions[i]);
      const r = target.rot[i];
      if (r) bones[i].rotation.set(r[0], r[1], r[2]);
      else bones[i].rotation.set(0, 0, 0);
    }
    bones[0].position.add(target.hipOffset);
    this.avatarRoot.updateMatrixWorld(true);
  }

  private applyMorphWeights(autoBlinkWeight = 0): void {
    if (!this.currentRig?.headMesh) return;
    const infl = this.currentRig.headMesh.morphTargetInfluences;
    if (!infl || infl.length < 5) return;
    infl[0] = clamp(Math.max(this.state.morphs.Blink, autoBlinkWeight), 0, 1);
    infl[1] = clamp(this.state.morphs.Smile, 0, 1);
    infl[2] = clamp(this.state.morphs.Serious, 0, 1);
    infl[3] = clamp(this.state.morphs.MouthOpen, 0, 1);
    infl[4] = clamp(this.state.morphs.BrowUp, 0, 1);
  }

  private updateRuler(): void {
    disposeObjectTree(this.rulerGroup);
    this.rulerGroup.visible = this.state.showRuler;
    if (!this.state.showRuler) return;

    const heightM = this.state.heightCm / 100;
    const postX = -0.46;

    const postMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
    });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, heightM, 8), postMat);
    post.position.set(postX, heightM / 2, 0);
    this.rulerGroup.add(post);

    const tickMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.55,
    });
    for (let cm = 0; cm <= this.state.heightCm; cm += 10) {
      const isMajor = cm % 50 === 0;
      const tw = isMajor ? 0.055 : 0.025;
      const tick = new THREE.Mesh(new THREE.BoxGeometry(tw, 0.0025, 0.003), tickMat);
      tick.position.set(postX + tw / 2, cm / 100, 0);
      this.rulerGroup.add(tick);
    }

    const topBar = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.0025, 0.003),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.55 })
    );
    topBar.position.set(postX + 0.24, heightM, 0);
    this.rulerGroup.add(topBar);

    const labelC = document.createElement('canvas');
    labelC.width = 256;
    labelC.height = 96;
    const lctx = labelC.getContext('2d');
    if (lctx) {
      lctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      drawRoundedRectPath(lctx, 6, 6, 244, 84, 18);
      lctx.fill();
      lctx.strokeStyle = '#38bdf8';
      lctx.lineWidth = 3;
      lctx.stroke();
      lctx.fillStyle = '#e0f2fe';
      lctx.font = 'bold 34px Inter, sans-serif';
      lctx.textAlign = 'center';
      lctx.textBaseline = 'middle';
      lctx.fillText(`${this.state.heightCm} cm`, 128, 48);
    }

    const tex = new THREE.CanvasTexture(labelC);
    tex.colorSpace = THREE.SRGBColorSpace;
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
    sprite.scale.set(0.24, 0.09, 1);
    sprite.position.set(postX - 0.02, heightM + 0.075, 0);
    this.rulerGroup.add(sprite);
  }

  private panCamera(dx: number, dy: number): void {
    const panSpeed = this.camControl.goalRadius * 0.0014;
    const cosT = Math.cos(this.camControl.goalTheta);
    const sinT = Math.sin(this.camControl.goalTheta);
    const cosP = Math.cos(this.camControl.goalPhi);
    const sinP = Math.sin(this.camControl.goalPhi);
    const rx = cosT;
    const rz = -sinT;
    const ux = -cosP * sinT;
    const uy = sinP;
    const uz = -cosP * cosT;

    this.camControl.goalTargetX = clamp(
      this.camControl.goalTargetX - dx * panSpeed * rx + dy * panSpeed * ux,
      -1.5,
      1.5
    );
    this.camControl.goalTargetY = clamp(
      this.camControl.goalTargetY + dy * panSpeed * uy,
      -0.05,
      2.2
    );
    this.camControl.goalTargetZ = clamp(
      this.camControl.goalTargetZ - dx * panSpeed * rz + dy * panSpeed * uz,
      -1.5,
      1.5
    );
  }

  private bindInputAndResize(): void {
    const domEl = this.renderer.domElement;

    const onContextMenu = (e: MouseEvent) => e.preventDefault();
    const onPointerDown = (e: PointerEvent) => {
      this.camControl.isDragging = true;
      this.camControl.dragMode = e.button === 2 || e.button === 1 || e.shiftKey ? 'pan' : 'orbit';
      this.camControl.lastX = e.clientX;
      this.camControl.lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!this.camControl.isDragging) return;
      const dx = e.clientX - this.camControl.lastX;
      const dy = e.clientY - this.camControl.lastY;
      this.camControl.lastX = e.clientX;
      this.camControl.lastY = e.clientY;

      if (this.camControl.dragMode === 'pan' || e.shiftKey) {
        this.panCamera(dx, dy);
      } else {
        this.camControl.goalTheta -= dx * 0.0095;
        this.camControl.goalPhi = clamp(
          this.camControl.goalPhi - dy * 0.008,
          0.06,
          Math.PI - 0.08
        );
      }
    };
    const onPointerUp = () => {
      this.camControl.isDragging = false;
    };
    const onDblClick = () => {
      this.camControl.goalTargetX = 0;
      this.camControl.goalTargetZ = 0;
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const dY = clamp(e.deltaY, -250, 250);
      this.camControl.goalRadius = clamp(
        this.camControl.goalRadius * Math.exp(dY * 0.0011),
        0.18,
        7.5
      );
    };
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        this.camControl.isDragging = false;
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        this.camControl.pinchStartDist = Math.hypot(dx, dy);
        this.camControl.pinchStartRadius = this.camControl.goalRadius;
        this.camControl.pinchMidX = (e.touches[0].clientX + e.touches[1].clientX) * 0.5;
        this.camControl.pinchMidY = (e.touches[0].clientY + e.touches[1].clientY) * 0.5;
      }
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length === 2 && this.camControl.pinchStartDist > 0) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const dy = e.touches[0].clientY - e.touches[1].clientY;
        const dist = Math.hypot(dx, dy);
        const scale = this.camControl.pinchStartDist / Math.max(dist, 1);
        this.camControl.goalRadius = clamp(this.camControl.pinchStartRadius * scale, 0.18, 7.5);
        const midX = (e.touches[0].clientX + e.touches[1].clientX) * 0.5;
        const midY = (e.touches[0].clientY + e.touches[1].clientY) * 0.5;
        this.panCamera(midX - this.camControl.pinchMidX, midY - this.camControl.pinchMidY);
        this.camControl.pinchMidX = midX;
        this.camControl.pinchMidY = midY;
      }
    };

    const handleResize = () => {
      if (this.disposed) return;
      const w = Math.max(this.container.clientWidth, 1);
      const h = Math.max(this.container.clientHeight, 1);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    domEl.addEventListener('contextmenu', onContextMenu);
    domEl.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('dblclick', onDblClick);
    domEl.addEventListener('wheel', onWheel, { passive: false });
    domEl.addEventListener('touchstart', onTouchStart, { passive: true });
    domEl.addEventListener('touchmove', onTouchMove, { passive: true });
    window.addEventListener('resize', handleResize);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(handleResize);
      this.resizeObserver.observe(this.container);
    }

    this.cleanupListeners.push(() => {
      domEl.removeEventListener('contextmenu', onContextMenu);
      domEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      domEl.removeEventListener('dblclick', onDblClick);
      domEl.removeEventListener('wheel', onWheel);
      domEl.removeEventListener('touchstart', onTouchStart);
      domEl.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('resize', handleResize);
    });
  }

  private renderFrame(): void {
    const now = performance.now();
    const rawDt = Math.max(0, (now - this.lastTickTime) / 1000);
    const dt = Math.min(rawDt, 0.05);
    const animDt = Math.min(rawDt, 0.25);
    this.lastTickTime = now;
    this.elapsedSeconds += animDt;
    const elapsed = this.elapsedSeconds;

    this.stepLightingTransition(dt);

    if (this.state.autoRotate && !this.camControl.isDragging) {
      this.camControl.goalTheta += animDt * 0.24;
    }

    const camLerp = this.isSoftwareGl ? 0.88 : 1 - Math.exp(-16 * dt);
    this.camControl.theta += (this.camControl.goalTheta - this.camControl.theta) * camLerp;
    this.camControl.phi += (this.camControl.goalPhi - this.camControl.phi) * camLerp;
    this.camControl.radius += (this.camControl.goalRadius - this.camControl.radius) * camLerp;
    this.camControl.targetX += (this.camControl.goalTargetX - this.camControl.targetX) * camLerp;
    this.camControl.targetY += (this.camControl.goalTargetY - this.camControl.targetY) * camLerp;
    this.camControl.targetZ += (this.camControl.goalTargetZ - this.camControl.targetZ) * camLerp;

    const sinPhi = Math.sin(this.camControl.phi);
    this.camera.position.set(
      this.camControl.targetX + this.camControl.radius * sinPhi * Math.sin(this.camControl.theta),
      this.camControl.targetY + this.camControl.radius * Math.cos(this.camControl.phi),
      this.camControl.targetZ + this.camControl.radius * sinPhi * Math.cos(this.camControl.theta)
    );
    this.camera.lookAt(
      this.camControl.targetX,
      this.camControl.targetY,
      this.camControl.targetZ
    );

    if (this.currentRig) {
      const { bones, bindPositions, hRatio, headMesh } = this.currentRig;
      const lerpK = this.isSoftwareGl ? 0.85 : 1 - Math.exp(-10 * dt);

      if (this.state.activeClip) {
        this.clipElapsed += animDt;
        const clipFrame = evaluateAvatarAnimationClip(
          this.state.activeClip,
          this.clipElapsed,
          hRatio,
          this.state.morphs
        );
        this.tmpHipGoal.set(
          bindPositions[0].x + clipFrame.hipOffset[0],
          bindPositions[0].y + clipFrame.hipOffset[1],
          bindPositions[0].z + clipFrame.hipOffset[2]
        );
        bones[0].position.lerp(this.tmpHipGoal, lerpK);

        for (let i = 0; i < bones.length; i++) {
          const r = clipFrame.rot[i];
          this.tmpEuler.set(r ? r[0] : 0, r ? r[1] : 0, r ? r[2] : 0);
          this.tmpQuat.setFromEuler(this.tmpEuler);
          bones[i].quaternion.slerp(this.tmpQuat, lerpK);
        }

        const infl = headMesh?.morphTargetInfluences;
        if (infl && infl.length >= 5) {
          for (let m = 0; m < 5; m++) {
            infl[m] = clamp(clipFrame.morphs[m], 0, 1);
          }
        }
      } else {
        const target = getPoseTargets(this.state.pose, hRatio);

        this.tmpHipGoal.copy(bindPositions[0]).add(target.hipOffset);
        if (this.state.liveAnim) {
          this.tmpHipGoal.y += Math.sin(elapsed * 1.9) * 0.0022;
        }
        bones[0].position.lerp(this.tmpHipGoal, lerpK);

        for (let i = 0; i < bones.length; i++) {
          const baseR = target.rot[i];
          let rx = baseR ? baseR[0] : 0;
          let ry = baseR ? baseR[1] : 0;
          let rz = baseR ? baseR[2] : 0;

          if (this.state.liveAnim) {
            if (i === BONE_IDX.Spine1) rx += Math.sin(elapsed * 1.9) * 0.012;
            if (i === BONE_IDX.Head) ry += Math.sin(elapsed * 0.85) * 0.016;
          }

          this.tmpEuler.set(rx, ry, rz);
          this.tmpQuat.setFromEuler(this.tmpEuler);
          bones[i].quaternion.slerp(this.tmpQuat, lerpK);
        }

        let autoBlink = 0;
        if (this.state.liveAnim) {
          const blinkPhase = elapsed % 4.3;
          if (blinkPhase > 4.1) {
            autoBlink = Math.sin(((blinkPhase - 4.1) / 0.2) * Math.PI);
          }
        }
        this.applyMorphWeights(autoBlink);
      }
    }

    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Software WebGL frame pacing: wait for the current frame's GL fence before
   * scheduling the next frame so headless SwiftShader never saturates the main thread.
   */
  private afterDraw(fn: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      this.paceTimerId = window.setTimeout(fn, 160);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      this.paceTimerId = window.setTimeout(fn, 160);
      return;
    }
    gl.flush();
    const deadline = performance.now() + 800;
    const poll = () => {
      if (this.disposed) {
        gl.deleteSync(sync);
        return;
      }
      if (
        gl.clientWaitSync(sync, 0, 0) !== gl.TIMEOUT_EXPIRED ||
        performance.now() >= deadline
      ) {
        gl.deleteSync(sync);
        this.paceTimerId = window.setTimeout(fn, 140);
      } else {
        this.paceTimerId = window.setTimeout(poll, 24);
      }
    };
    this.paceTimerId = window.setTimeout(poll, 24);
  }

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => {
        if (this.disposed) return;
        this.renderFrame();
        this.scheduleNextTick();
      });
    } else {
      this.rafId = requestAnimationFrame(() => {
        if (this.disposed) return;
        this.renderFrame();
        this.scheduleNextTick();
      });
    }
  }
}
