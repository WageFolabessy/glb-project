import type { LightingPreset } from '../types/avatar';
import { clamp, smoothstep } from '../utils/math';

export interface DirectionalLightSpec {
  colorHex: number;
  intensity: number;
  position: readonly [number, number, number];
}

export interface HemisphereLightSpec {
  skyHex: number;
  groundHex: number;
  intensity: number;
}

export interface LightingPresetConfig {
  id: LightingPreset;
  label: string;
  shortDesc: string;
  swatchHex: string;
  backgroundHex: number;
  fogHex: number;
  fogDensity: number;
  floorHex: number;
  gridColorHex: number;
  ringHex: number;
  ringOpacity: number;
  contactShadowOpacity: number;
  exposure: number;
  envIntensity: number;
  hemi: HemisphereLightSpec;
  key: DirectionalLightSpec;
  fill: DirectionalLightSpec;
  rim: DirectionalLightSpec;
}

export const LIGHTING_PRESETS: ReadonlyArray<LightingPresetConfig> = [
  {
    id: 'studio',
    label: 'Studio',
    shortDesc: 'Softbox seimbang dengan rim biru dingin',
    swatchHex: '#38bdf8',
    backgroundHex: 0x0b1120,
    fogHex: 0x0b1120,
    fogDensity: 0.056,
    floorHex: 0x0f172a,
    gridColorHex: 0x1e293b,
    ringHex: 0x38bdf8,
    ringOpacity: 0.34,
    contactShadowOpacity: 0.58,
    exposure: 1.07,
    envIntensity: 0.58,
    hemi: {
      skyHex: 0xeef6ff,
      groundHex: 0x1e2538,
      intensity: 0.94,
    },
    key: {
      colorHex: 0xfff0dd,
      intensity: 1.82,
      position: [2.15, 3.35, 2.55],
    },
    fill: {
      colorHex: 0xcde4ff,
      intensity: 0.66,
      position: [-2.45, 1.8, 1.9],
    },
    rim: {
      colorHex: 0x8be0ff,
      intensity: 0.95,
      position: [-0.85, 2.6, -2.55],
    },
  },
  {
    id: 'daylight',
    label: 'Siang Alami',
    shortDesc: 'Cahaya matahari cerah & pantulan langit alami',
    swatchHex: '#7dd3fc',
    backgroundHex: 0xbdcfe3,
    fogHex: 0xbdcfe3,
    fogDensity: 0.042,
    floorHex: 0xa2b5ca,
    gridColorHex: 0x869ab0,
    ringHex: 0x0284c7,
    ringOpacity: 0.34,
    contactShadowOpacity: 0.44,
    exposure: 1.02,
    envIntensity: 0.72,
    hemi: {
      skyHex: 0xe5f2ff,
      groundHex: 0x7e746a,
      intensity: 1.16,
    },
    key: {
      colorHex: 0xfffaf0,
      intensity: 2.15,
      position: [2.6, 4.35, 2.2],
    },
    fill: {
      colorHex: 0xc4e0ff,
      intensity: 0.58,
      position: [-2.6, 2.3, 1.85],
    },
    rim: {
      colorHex: 0xeef7ff,
      intensity: 0.72,
      position: [-1.2, 3.2, -2.4],
    },
  },
  {
    id: 'warm',
    label: 'Hangat',
    shortDesc: 'Nuansa golden hour amber & bayangan lembut',
    swatchHex: '#f59e0b',
    backgroundHex: 0x1a1311,
    fogHex: 0x1a1311,
    fogDensity: 0.058,
    floorHex: 0x241a16,
    gridColorHex: 0x3b2a24,
    ringHex: 0xf59e0b,
    ringOpacity: 0.38,
    contactShadowOpacity: 0.62,
    exposure: 1.08,
    envIntensity: 0.5,
    hemi: {
      skyHex: 0xffdfb8,
      groundHex: 0x2b1d19,
      intensity: 0.86,
    },
    key: {
      colorHex: 0xffc98b,
      intensity: 2.1,
      position: [2.45, 2.45, 2.35],
    },
    fill: {
      colorHex: 0x9eb8e8,
      intensity: 0.56,
      position: [-2.3, 1.75, 1.85],
    },
    rim: {
      colorHex: 0xffb45c,
      intensity: 1.12,
      position: [-1.05, 2.35, -2.35],
    },
  },
  {
    id: 'dramatic',
    label: 'Dramatis',
    shortDesc: 'Kontras editorial samping dengan rim tajam',
    swatchHex: '#818cf8',
    backgroundHex: 0x070a12,
    fogHex: 0x070a12,
    fogDensity: 0.068,
    floorHex: 0x0b0f1c,
    gridColorHex: 0x1b2338,
    ringHex: 0x818cf8,
    ringOpacity: 0.36,
    contactShadowOpacity: 0.68,
    exposure: 1.05,
    envIntensity: 0.36,
    hemi: {
      skyHex: 0xbcd0f0,
      groundHex: 0x111524,
      intensity: 0.48,
    },
    key: {
      colorHex: 0xffe8cc,
      intensity: 2.38,
      position: [2.85, 3.05, 1.55],
    },
    fill: {
      colorHex: 0x8ab4f8,
      intensity: 0.34,
      position: [-2.5, 1.55, 1.4],
    },
    rim: {
      colorHex: 0xc7e2ff,
      intensity: 1.42,
      position: [-1.35, 2.7, -2.25],
    },
  },
];

export function getLightingPresetConfig(preset: LightingPreset): LightingPresetConfig {
  return LIGHTING_PRESETS.find((p) => p.id === preset) ?? LIGHTING_PRESETS[0];
}

export interface NeckShadowComponents {
  underChin: number;
  underHair: number;
  underCollar: number;
  totalOcclusion: number;
}

/**
 * Pure anatomical contact-shadow evaluator for the dedicated neck UV zone
 * (`uFrac`: 0 = back nape, 0.25 = right side, 0.5 = front throat, 0.75 = left side, 1 = back nape;
 *  `vNorm`: 0 = lower chest inside shirt, ~0.40 = shirt collar rim, 0.80..1.0 = under chin & jaw).
 * Returns normalized soft shadow intensities in [0..1] for under-chin, under-hair, and under-collar AO.
 */
export function evaluateNeckContactShadow(
  uFrac: number,
  vNorm: number,
  hasJacket: boolean
): NeckShadowComponents {
  const u = ((uFrac % 1) + 1) % 1;
  const v = clamp(vNorm, 0, 1);

  // Distance from front throat center (u = 0.5) wrapped to [0..0.5]
  const frontDist = Math.abs(u - 0.5);
  // Front-facing weight (1 at anterior throat, tapering smoothly around jaw angles)
  const frontMask = Math.exp(-Math.pow(frontDist / 0.23, 2));
  // Jawline curves slightly higher laterally than directly beneath the chin tip
  const chinReachV = 0.58 + frontDist * 0.42;
  const underChin =
    smoothstep(chinReachV, 0.94, v) * (0.28 + 0.72 * frontMask) * 0.42;

  // Long wavy hair drapes down behind the nape (u near 0 or 1) and lateral neck sides
  const backDist = Math.min(u, 1 - u); // 0 at center nape, 0.5 at front throat
  const hairWrap = Math.exp(-Math.pow(backDist / 0.24, 2));
  const hairVertical = smoothstep(0.28, 0.58, v);
  const underHair = hairWrap * hairVertical * 0.34;

  // Soft contact shadow directly above & inside the shirt / jacket collar rim (v ~ 0.36..0.54)
  const collarBase = hasJacket ? 0.3 : 0.22;
  const collarBand =
    (1 - smoothstep(0.39, 0.56, v)) * smoothstep(0.14, 0.35, v) * collarBase;
  // Slightly deeper along lateral & rear neck where jacket stand collar sits higher
  const collarRearBoost = hasJacket ? (1 - frontMask) * 0.09 * (1 - smoothstep(0.45, 0.64, v)) : 0;
  const underCollar = clamp(collarBand + collarRearBoost, 0, 0.42);

  // Combine via soft probabilistic complement so overlapping shadows never turn harsh black
  const totalOcclusion = clamp(
    1 - (1 - underChin) * (1 - underHair) * (1 - underCollar),
    0,
    0.58
  );

  return {
    underChin,
    underHair,
    underCollar,
    totalOcclusion,
  };
}
