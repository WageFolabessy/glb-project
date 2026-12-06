export interface PbrMaterialSpec {
  roughness: number;
  exportRoughness: number;
  metalness: number;
  bumpScale: number;
  envMapIntensity: number;
  sheen?: number;
  sheenRoughness?: number;
  sheenColor?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
}

export const USER_REFERENCE_FACE_URL = '/assets/aistudio/IMG_20261121_114540_234531d4.jpg';

export const USER_REFERENCE_PHOTO_CALIBRATION = {
  photoScale: 1.0,
  photoOffsetY: 0,
  photoOpacity: 0.94,
} as const;

export const PBR_SPECS: Record<string, PbrMaterialSpec> = {
  faceSkin: {
    // roughness = 1.0 multiplies skinRoughnessTexture (0.12 eyes, 0.46 T-zone, 0.66 cheeks, 0.78 jaw/under-chin)
    roughness: 1.0,
    exportRoughness: 0.56,
    metalness: 0.0,
    bumpScale: 0.0022,
    envMapIntensity: 0.54,
    sheen: 0.18,
    sheenRoughness: 0.68,
    sheenColor: 0xe9a98a,
  },
  bodySkin: {
    roughness: 0.64,
    exportRoughness: 0.64,
    metalness: 0.0,
    bumpScale: 0.0017,
    envMapIntensity: 0.48,
    sheen: 0.14,
    sheenRoughness: 0.72,
    sheenColor: 0xe6a788,
  },
  fingernails: {
    roughness: 0.24,
    exportRoughness: 0.24,
    metalness: 0.0,
    bumpScale: 0.0005,
    envMapIntensity: 0.85,
    clearcoat: 0.62,
    clearcoatRoughness: 0.16,
  },
  hair: {
    // roughness = 1.0 multiplies hairRoughnessTexture (0.50..0.78 across natural dry 2C-3A jet-black curls)
    roughness: 1.0,
    exportRoughness: 0.62,
    metalness: 0.0,
    bumpScale: 0.0074,
    envMapIntensity: 0.22,
    sheen: 0.08,
    sheenRoughness: 0.72,
    sheenColor: 0x141216,
  },
  innerShirt: {
    roughness: 0.88,
    exportRoughness: 0.88,
    metalness: 0.0,
    bumpScale: 0.002,
    envMapIntensity: 0.32,
    sheen: 0.1,
    sheenRoughness: 0.92,
    sheenColor: 0x8b95a5,
  },
  denimJacket: {
    roughness: 1.0,
    exportRoughness: 0.84,
    metalness: 0.02,
    bumpScale: 0.0078,
    envMapIntensity: 0.38,
    sheen: 0.14,
    sheenRoughness: 0.84,
    sheenColor: 0x5c6675,
  },
  denimPants: {
    roughness: 1.0,
    exportRoughness: 0.86,
    metalness: 0.02,
    bumpScale: 0.0074,
    envMapIntensity: 0.36,
    sheen: 0.13,
    sheenRoughness: 0.85,
    sheenColor: 0x4b5563,
  },
  denimCuff: {
    roughness: 0.88,
    exportRoughness: 0.88,
    metalness: 0.02,
    bumpScale: 0.0052,
    envMapIntensity: 0.34,
    sheen: 0.12,
    sheenRoughness: 0.88,
    sheenColor: 0x9ca3af,
  },
  leatherPatch: {
    roughness: 0.56,
    exportRoughness: 0.56,
    metalness: 0.04,
    bumpScale: 0.0026,
    envMapIntensity: 0.62,
  },
  shoeUpperCanvas: {
    roughness: 1.0,
    exportRoughness: 0.88,
    metalness: 0.0,
    bumpScale: 0.0038,
    envMapIntensity: 0.3,
    sheen: 0.08,
    sheenRoughness: 0.92,
    sheenColor: 0x6b4d3b,
  },
  shoeRubberSole: {
    // roughness = 1.0 multiplies shoeSoleRoughnessTexture (0.24 glossy toe/foxing, 0.48 bumper)
    roughness: 1.0,
    exportRoughness: 0.3,
    metalness: 0.02,
    bumpScale: 0.0028,
    envMapIntensity: 0.9,
    clearcoat: 0.32,
    clearcoatRoughness: 0.24,
  },
  shoeLaces: {
    roughness: 0.92,
    exportRoughness: 0.92,
    metalness: 0.0,
    bumpScale: 0.0018,
    envMapIntensity: 0.28,
  },
  socks: {
    roughness: 0.92,
    exportRoughness: 0.92,
    metalness: 0.0,
    bumpScale: 0.0022,
    envMapIntensity: 0.28,
  },
  dogTagPhoto: {
    roughness: 0.3,
    exportRoughness: 0.3,
    metalness: 0.82,
    bumpScale: 0.0012,
    envMapIntensity: 1.15,
  },
  dogTagText: {
    roughness: 0.28,
    exportRoughness: 0.28,
    metalness: 0.86,
    bumpScale: 0.0014,
    envMapIntensity: 1.2,
  },
  hardwareMetal: {
    roughness: 0.24,
    exportRoughness: 0.24,
    metalness: 0.9,
    bumpScale: 0.001,
    envMapIntensity: 1.25,
  },
};

export interface FacePhotoRect {
  drawX: number;
  drawY: number;
  drawW: number;
  drawH: number;
}

/**
 * Pure geometry helper computing target canvas placement for projected frontal portrait images
 * so the portrait's facial features (eyes ~40.4% from top, lips ~56%) map cleanly onto the 3D
 * spherical equirectangular head UV landmarks (eyes at 49.4%, lips at 65.3%) without stretching.
 */
export function computeFacePhotoRect(
  canvasW: number,
  canvasH: number,
  imgW: number,
  imgH: number,
  photoScale: number,
  photoOffsetY: number
): FacePhotoRect {
  const safeImgW = Math.max(imgW, 1);
  const safeImgH = Math.max(imgH, 1);
  const clampedScale = Math.min(Math.max(photoScale, 0.5), 2.0);
  const drawW = canvasW * 0.64 * clampedScale;
  // Equirectangular UV spans 360deg horizontally vs 180deg vertically; 1.18x compensates facial height ratio
  const drawH = drawW * (safeImgH / safeImgW) * 1.18;
  const drawX = canvasW * 0.5 - drawW * 0.5;
  // Anchor portrait eye line (~40.4% from top of standard frontal selfie) to UV eye line (49.4%)
  const drawY = canvasH * 0.494 - drawH * 0.404 + photoOffsetY * 2.2;
  return { drawX, drawY, drawW, drawH };
}
