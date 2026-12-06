import type * as THREE from 'three';

export const BONE_IDX = {
  Hips: 0,
  Spine: 1,
  Spine1: 2,
  Spine2: 3,
  Neck: 4,
  Head: 5,
  LeftShoulder: 6,
  LeftArm: 7,
  LeftForeArm: 8,
  LeftHand: 9,
  RightShoulder: 10,
  RightArm: 11,
  RightForeArm: 12,
  RightHand: 13,
  LeftUpLeg: 14,
  LeftLeg: 15,
  LeftFoot: 16,
  LeftToeBase: 17,
  RightUpLeg: 18,
  RightLeg: 19,
  RightFoot: 20,
  RightToeBase: 21,
} as const;

export type BoneName = keyof typeof BONE_IDX;
export type BoneIndex = (typeof BONE_IDX)[BoneName];

export const MORPH_TARGET_NAMES = [
  'Blink',
  'Smile',
  'Serious',
  'MouthOpen',
  'BrowUp',
] as const;

export type MorphTargetName = (typeof MORPH_TARGET_NAMES)[number];

export type PoseName = 'apose' | 'relaxed' | 'cafe' | 'sit';
export const ANIMATION_CLIP_IDS = [
  'Idle_Breathe',
  'Walk_Cycle',
  'Wave_Hello',
  'Sit_Idle',
  'Talk_Express',
] as const;
export type AnimationClipId = (typeof ANIMATION_CLIP_IDS)[number];

export type ExpressionPreset = 'neutral' | 'serious' | 'smile' | 'talk';
export type JacketStyle = 'charcoal_trucker' | 'indigo_trucker' | 'none';
export type ShirtStyle = 'black_beatles' | 'white_graphic' | 'grey_vneck' | 'plain_dark';
export type PantsStyle = 'black_faded' | 'slate_blue' | 'ice_blue';
export type ShoeStyle = 'brown_chuck' | 'black_chuck';
export type CameraPreset = 'full' | 'face' | 'necklace' | 'shoes' | 'side' | 'back';
export const LIGHTING_PRESET_IDS = ['studio', 'daylight', 'warm', 'dramatic'] as const;
export type LightingPreset = (typeof LIGHTING_PRESET_IDS)[number];

export type MorphWeights = Record<MorphTargetName, number>;

export interface AvatarState {
  heightCm: number;
  weightKg: number;
  skinColor: string;
  hairVolume: number;
  jacketStyle: JacketStyle;
  jacketOpen: boolean;
  shirtStyle: ShirtStyle;
  pantsStyle: PantsStyle;
  shoeStyle: ShoeStyle;
  lightingPreset: LightingPreset;
  showNecklace: boolean;
  showRuler: boolean;
  showSkeleton: boolean;
  pose: PoseName;
  activeClip: AnimationClipId | null;
  exportClips: AnimationClipId[];
  liveAnim: boolean;
  autoRotate: boolean;
  morphs: MorphWeights;
  faceImage: HTMLImageElement | null;
  photoScale: number;
  photoOffsetY: number;
  photoOpacity: number;
  dogTagImage: HTMLImageElement | null;
}

export interface InspectorStats {
  meshes: number;
  bones: number;
  morphs: number;
}

export interface BoneDef {
  name: BoneName;
  parent: number;
  pos: THREE.Vector3;
}

export interface RigData {
  bones: THREE.Bone[];
  boneDefs: BoneDef[];
  boneInverses: THREE.Matrix4[];
  skeleton: THREE.Skeleton;
  bindPositions: THREE.Vector3[];
  aPoseRad: number;
  skinnedMeshes: THREE.SkinnedMesh[];
  headMesh: THREE.SkinnedMesh | null;
  hRatio: number;
}

export const DEFAULT_AVATAR_STATE: AvatarState = {
  heightCm: 172,
  weightKg: 50,
  skinColor: '#C6926C',
  hairVolume: 1.0,
  jacketStyle: 'charcoal_trucker',
  jacketOpen: true,
  shirtStyle: 'black_beatles',
  pantsStyle: 'black_faded',
  shoeStyle: 'brown_chuck',
  lightingPreset: 'studio',
  showNecklace: true,
  showRuler: false,
  showSkeleton: false,
  pose: 'relaxed',
  activeClip: null,
  exportClips: [...ANIMATION_CLIP_IDS],
  liveAnim: true,
  autoRotate: false,
  morphs: {
    Blink: 0.0,
    Smile: 0.0,
    Serious: 0.25,
    MouthOpen: 0.0,
    BrowUp: 0.0,
  },
  faceImage: null,
  photoScale: 1.0,
  photoOffsetY: 0,
  photoOpacity: 0.94,
  dogTagImage: null,
};

export const EXPRESSION_PRESETS: Record<ExpressionPreset, MorphWeights> = {
  neutral: { Serious: 0.0, Smile: 0.0, MouthOpen: 0.0, Blink: 0.0, BrowUp: 0.0 },
  serious: { Serious: 0.8, Smile: 0.0, MouthOpen: 0.0, Blink: 0.0, BrowUp: 0.15 },
  smile: { Serious: 0.0, Smile: 0.85, MouthOpen: 0.05, Blink: 0.0, BrowUp: 0.25 },
  talk: { Serious: 0.2, Smile: 0.15, MouthOpen: 0.68, Blink: 0.0, BrowUp: 0.35 },
};

export const SKIN_TONES = [
  { hex: '#D8AD8A', label: 'Kuning Langsat' },
  { hex: '#C6926C', label: 'Sawo Matang Cerah' },
  { hex: '#B07A57', label: 'Sawo Matang' },
  { hex: '#946243', label: 'Cokelat Hangat' },
] as const;
