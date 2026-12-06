import * as THREE from 'three';
import { BONE_IDX, type AnimationClipId, type MorphWeights } from '../types/avatar';
import { clamp } from '../utils/math';
import { getPoseTargets } from './skeleton';

export interface AnimationClipMeta {
  id: AnimationClipId;
  label: string;
  duration: number;
  fps: number;
  description: string;
}

export const ANIMATION_CLIP_CATALOG: ReadonlyArray<AnimationClipMeta> = [
  {
    id: 'Idle_Breathe',
    label: 'Idle Napas',
    duration: 4.0,
    fps: 15,
    description: 'Berdiri santai, napas alami & kedip mata',
  },
  {
    id: 'Walk_Cycle',
    label: 'Jalan (Walk)',
    duration: 1.2,
    fps: 24,
    description: 'Siklus langkah kaki, pinggul & ayunan lengan',
  },
  {
    id: 'Wave_Hello',
    label: 'Lambaian',
    duration: 2.4,
    fps: 20,
    description: 'Melambaikan tangan kanan dengan senyum ramah',
  },
  {
    id: 'Sit_Idle',
    label: 'Duduk Santai',
    duration: 4.0,
    fps: 15,
    description: 'Postur duduk rileks, napas & kedip alami',
  },
  {
    id: 'Talk_Express',
    label: 'Bicara',
    duration: 3.2,
    fps: 20,
    description: 'Gestur tangan, anggukan & gerak bibir ekspresif',
  },
];

export const ANIMATION_CLIP_MAP: Record<AnimationClipId, AnimationClipMeta> = {
  Idle_Breathe: ANIMATION_CLIP_CATALOG[0],
  Walk_Cycle: ANIMATION_CLIP_CATALOG[1],
  Wave_Hello: ANIMATION_CLIP_CATALOG[2],
  Sit_Idle: ANIMATION_CLIP_CATALOG[3],
  Talk_Express: ANIMATION_CLIP_CATALOG[4],
};

export interface EvaluatedClipFrame {
  hipOffset: [number, number, number];
  rot: Partial<Record<number, [number, number, number]>>;
  /** Ordered as [Blink, Smile, Serious, MouthOpen, BrowUp] matching MORPH_TARGET_NAMES */
  morphs: [number, number, number, number, number];
}

export interface BakedAnimationClipData {
  name: AnimationClipId;
  duration: number;
  times: Float32Array;
  hipTranslations: Float32Array;
  boneRotations: Array<{ boneIndex: number; values: Float32Array }>;
  morphWeights: Float32Array;
}

function addRot(
  rot: Partial<Record<number, [number, number, number]>>,
  idx: number,
  dx: number,
  dy: number,
  dz: number
): void {
  const cur = rot[idx];
  if (cur) {
    rot[idx] = [cur[0] + dx, cur[1] + dy, cur[2] + dz];
  } else {
    rot[idx] = [dx, dy, dz];
  }
}

function pulseBell(u: number, center: number, halfWidth: number): number {
  const d = Math.abs(u - center);
  if (d >= halfWidth) return 0;
  return Math.cos((d / halfWidth) * Math.PI * 0.5) ** 2;
}

function smoothWindow(u: number, start: number, end: number, edge: number): number {
  if (u <= start || u >= end) return 0;
  let w = 1;
  if (u < start + edge) {
    const t = (u - start) / edge;
    w = t * t * (3 - 2 * t);
  } else if (u > end - edge) {
    const t = (end - u) / edge;
    w = t * t * (3 - 2 * t);
  }
  return w;
}

// Bind-pose right-arm orthonormal basis (matches A-pose tilt aPoseRad = 0.54 in skeleton.ts)
const WAVE_APOSE_RAD = 0.54;
const WAVE_U_BIND = new THREE.Vector3(-Math.sin(WAVE_APOSE_RAD), -Math.cos(WAVE_APOSE_RAD), 0).normalize();
const WAVE_P_BIND = new THREE.Vector3(Math.cos(WAVE_APOSE_RAD), -Math.sin(WAVE_APOSE_RAD), 0).normalize();
const WAVE_T_BIND = new THREE.Vector3(0, 0, 1);
const WAVE_BIND_BASIS_T = new THREE.Matrix4().makeBasis(WAVE_U_BIND, WAVE_P_BIND, WAVE_T_BIND).transpose();

const _wU = new THREE.Vector3();
const _wT = new THREE.Vector3();
const _wP = new THREE.Vector3();
const _wUpper = new THREE.Vector3();
const _wMatTarg = new THREE.Matrix4();
const _wMatRot = new THREE.Matrix4();
const _wQArmBase = new THREE.Quaternion();
const _wQForeBase = new THREE.Quaternion();
const _wQArmTarget = new THREE.Quaternion();
const _wQArmExt = new THREE.Quaternion();
const _wQForeWorld = new THREE.Quaternion();
const _wQForeLocal = new THREE.Quaternion();
const _wQArm = new THREE.Quaternion();
const _wQFore = new THREE.Quaternion();
const _wQHand = new THREE.Quaternion();
const _wEuler = new THREE.Euler(0, 0, 0, 'XYZ');

function solveNaturalWaveArm(
  armBase: [number, number, number],
  foreBase: [number, number, number],
  raiseEnv: number,
  waveOsc: number
): {
  arm: [number, number, number];
  foreArm: [number, number, number];
  hand: [number, number, number];
} {
  _wQArmBase.setFromEuler(_wEuler.set(armBase[0], armBase[1], armBase[2], 'XYZ'));
  _wQForeBase.setFromEuler(_wEuler.set(foreBase[0], foreBase[1], foreBase[2], 'XYZ'));

  // Relaxed upper arm: elbow hangs comfortably below shoulder & slightly forward, never splayed wide
  _wUpper.set(-0.48 + waveOsc * 0.045, -0.62, 0.62).normalize();
  _wQArmTarget.setFromUnitVectors(WAVE_U_BIND, _wUpper);
  _wQArmExt.setFromAxisAngle(_wUpper, 0.14);
  _wQArmTarget.premultiply(_wQArmExt);

  // Upright forearm beside the right shoulder with open palm facing warmly forward;
  // all forearm pronation & side-to-side wave sweep live in the arm/forearm, NEVER twisted at the wrist!
  _wU.set(-0.17 + waveOsc * 0.22, 0.89, 0.42).normalize();
  _wP.set(0.2, -0.15, 0.96).normalize();
  _wT.crossVectors(_wU, _wP).normalize();
  _wP.crossVectors(_wT, _wU).normalize();

  _wMatTarg.makeBasis(_wU, _wP, _wT);
  _wMatRot.multiplyMatrices(_wMatTarg, WAVE_BIND_BASIS_T);
  _wQForeWorld.setFromRotationMatrix(_wMatRot);
  _wQForeLocal.copy(_wQArmTarget).invert().multiply(_wQForeWorld);

  _wQArm.copy(_wQArmBase).slerp(_wQArmTarget, raiseEnv);
  _wQFore.copy(_wQForeBase).slerp(_wQForeLocal, raiseEnv);

  // Keep wrist anatomically straight (ZERO twist!) with only a subtle +/-6deg radial-ulnar follow-through in the palm plane
  _wQHand.setFromAxisAngle(WAVE_P_BIND, waveOsc * 0.1);

  _wEuler.setFromQuaternion(_wQArm, 'XYZ');
  const arm: [number, number, number] = [_wEuler.x, _wEuler.y, _wEuler.z];
  _wEuler.setFromQuaternion(_wQFore, 'XYZ');
  const foreArm: [number, number, number] = [_wEuler.x, _wEuler.y, _wEuler.z];
  _wEuler.setFromQuaternion(_wQHand, 'XYZ');
  const hand: [number, number, number] = [_wEuler.x, _wEuler.y, _wEuler.z];

  return { arm, foreArm, hand };
}

/**
 * Pure deterministic animation evaluator shared identically between live 3D viewport preview
 * and glTF 2.0 (.glb) keyframe baking. Guaranteed seamless loop: frame(0) == frame(duration).
 */
export function evaluateAvatarAnimationClip(
  clipId: AnimationClipId,
  timeSec: number,
  hRatio: number,
  baseMorphs: MorphWeights
): EvaluatedClipFrame {
  const meta = ANIMATION_CLIP_MAP[clipId];
  const duration = meta.duration;
  const wrapped = ((timeSec % duration) + duration) % duration;
  const u = wrapped / duration; // [0, 1)
  const tau = u * Math.PI * 2;

  const baseSmile = clamp(baseMorphs.Smile, 0, 1);
  const baseSerious = clamp(baseMorphs.Serious, 0, 1);
  const baseMouth = clamp(baseMorphs.MouthOpen, 0, 1);
  const baseBrow = clamp(baseMorphs.BrowUp, 0, 1);
  const baseBlink = clamp(baseMorphs.Blink, 0, 1);

  if (clipId === 'Idle_Breathe') {
    const base = getPoseTargets('relaxed', hRatio);
    const rot: Partial<Record<number, [number, number, number]>> = { ...base.rot };
    const breath = Math.sin(tau);
    const breath2 = Math.sin(tau * 2);
    const sway = Math.sin(tau);

    const hipOffset: [number, number, number] = [
      Math.sin(tau) * 0.005,
      base.hipOffset.y + breath * 0.0038 * hRatio,
      0,
    ];

    addRot(rot, BONE_IDX.Hips, 0, sway * 0.015, sway * -0.01);
    addRot(rot, BONE_IDX.Spine, breath * 0.012, sway * 0.01, 0);
    addRot(rot, BONE_IDX.Spine1, breath * 0.018, 0, 0);
    addRot(rot, BONE_IDX.Spine2, breath * 0.012, 0, 0);
    addRot(rot, BONE_IDX.Neck, -breath * 0.01, Math.sin(tau + 0.5) * 0.025, 0);
    addRot(rot, BONE_IDX.Head, -breath * 0.014, Math.sin(tau + 0.7) * 0.045, Math.sin(tau) * 0.014);
    addRot(rot, BONE_IDX.LeftShoulder, 0, 0, -breath * 0.022);
    addRot(rot, BONE_IDX.RightShoulder, 0, 0, breath * 0.022);
    addRot(rot, BONE_IDX.LeftArm, breath2 * 0.012, 0, -breath * 0.018);
    addRot(rot, BONE_IDX.RightArm, -breath2 * 0.012, 0, breath * 0.018);
    addRot(rot, BONE_IDX.LeftForeArm, breath * 0.018, 0, 0);
    addRot(rot, BONE_IDX.RightForeArm, breath * 0.018, 0, 0);

    const blink = Math.max(baseBlink, pulseBell(u, 0.84, 0.045));
    return {
      hipOffset,
      rot,
      morphs: [blink, baseSmile, baseSerious, baseMouth, baseBrow],
    };
  }

  if (clipId === 'Walk_Cycle') {
    const rot: Partial<Record<number, [number, number, number]>> = {};
    const s = Math.sin(tau);
    const c = Math.cos(tau);
    const doubleBob = Math.cos(tau * 2);

    // Subtle natural vertical hip bounce (2 steps per cycle) & lateral weight shift
    const hipOffset: [number, number, number] = [
      s * 0.018,
      (-0.018 + (1 - doubleBob) * 0.015) * hRatio,
      0,
    ];

    // Pelvis counter-rotation and slight forward athletic lean
    rot[BONE_IDX.Hips] = [0.035, s * 0.085, -s * 0.042];
    rot[BONE_IDX.Spine] = [0.03, -s * 0.055, s * 0.028];
    rot[BONE_IDX.Spine1] = [0.025, -s * 0.055, s * 0.016];
    rot[BONE_IDX.Spine2] = [0.015, -s * 0.04, 0];
    rot[BONE_IDX.Neck] = [-0.03, s * 0.03, 0];
    rot[BONE_IDX.Head] = [-0.025, s * 0.035, -s * 0.015];

    // Arms swing naturally in opposition to legs (starting from downward relaxed A-pose offset)
    rot[BONE_IDX.LeftShoulder] = [0, -s * 0.04, -0.06];
    rot[BONE_IDX.RightShoulder] = [0, s * 0.04, 0.06];
    rot[BONE_IDX.LeftArm] = [s * 0.34 + 0.04, 0.03, -0.37];
    rot[BONE_IDX.RightArm] = [-s * 0.34 + 0.04, -0.03, 0.37];
    rot[BONE_IDX.LeftForeArm] = [-0.26 - Math.max(0, -s) * 0.36, 0, -0.04];
    rot[BONE_IDX.RightForeArm] = [-0.26 - Math.max(0, s) * 0.36, 0, 0.04];

    // Left leg stride: forward swing when -s > 0, backward push when -s < 0
    const leftHipPitch = -s * 0.44 - 0.04;
    const rightHipPitch = s * 0.44 - 0.04;
    // Knee flexion peaks during swing phase (c > 0 for left, c < 0 for right)
    const leftKnee = 0.08 + Math.max(0, c) * 0.68 + Math.max(0, -s) * 0.14;
    const rightKnee = 0.08 + Math.max(0, -c) * 0.68 + Math.max(0, s) * 0.14;

    const leftAnkle = -leftHipPitch * 0.28 - leftKnee * 0.32 + Math.max(0, s) * 0.2;
    const rightAnkle = -rightHipPitch * 0.28 - rightKnee * 0.32 + Math.max(0, -s) * 0.2;
    const leftToe = Math.max(0, s) * 0.26;
    const rightToe = Math.max(0, -s) * 0.26;

    rot[BONE_IDX.LeftUpLeg] = [leftHipPitch, 0.02, 0.015];
    rot[BONE_IDX.LeftLeg] = [leftKnee, 0, 0];
    rot[BONE_IDX.LeftFoot] = [leftAnkle, 0, 0];
    rot[BONE_IDX.LeftToeBase] = [leftToe, 0, 0];

    rot[BONE_IDX.RightUpLeg] = [rightHipPitch, -0.02, -0.015];
    rot[BONE_IDX.RightLeg] = [rightKnee, 0, 0];
    rot[BONE_IDX.RightFoot] = [rightAnkle, 0, 0];
    rot[BONE_IDX.RightToeBase] = [rightToe, 0, 0];

    return {
      hipOffset,
      rot,
      morphs: [baseBlink, baseSmile, Math.max(baseSerious, 0.15), baseMouth, baseBrow],
    };
  }

  if (clipId === 'Wave_Hello') {
    const base = getPoseTargets('relaxed', hRatio);
    const rot: Partial<Record<number, [number, number, number]>> = { ...base.rot };
    const raiseEnv = smoothWindow(u, 0.04, 0.96, 0.22);
    // Calm, friendly 2-cycle side-to-side wave pacing with soft ease-in/out
    const waveOsc = Math.sin((u - 0.2) * Math.PI * 4.5) * smoothWindow(u, 0.2, 0.82, 0.13);

    const hipOffset: [number, number, number] = [
      raiseEnv * 0.01,
      base.hipOffset.y + Math.sin(tau) * 0.004 * hRatio,
      0,
    ];

    addRot(rot, BONE_IDX.Spine, 0, -raiseEnv * 0.035, raiseEnv * 0.02);
    addRot(rot, BONE_IDX.Spine1, -raiseEnv * 0.018, -raiseEnv * 0.03, raiseEnv * 0.015);
    addRot(rot, BONE_IDX.Head, -raiseEnv * 0.025, raiseEnv * 0.06, -raiseEnv * 0.045);

    // Keep shoulder neutral and solve upper arm + forearm via shortest-arc quaternion slerp
    // so shoulder, elbow, and wrist all stay completely smooth & unbroken (zero wrist twist/kink!)
    rot[BONE_IDX.RightShoulder] = [0, 0, 0.06 * (1 - raiseEnv)];
    const armBase = base.rot[BONE_IDX.RightArm] ?? [0.03, -0.04, 0.34];
    const foreBase = base.rot[BONE_IDX.RightForeArm] ?? [-0.18, 0, 0.05];
    const solved = solveNaturalWaveArm(armBase, foreBase, raiseEnv, waveOsc);
    rot[BONE_IDX.RightArm] = solved.arm;
    rot[BONE_IDX.RightForeArm] = solved.foreArm;
    rot[BONE_IDX.RightHand] = solved.hand;

    const blink = Math.max(baseBlink, pulseBell(u, 0.15, 0.06));
    const smile = clamp(Math.max(baseSmile, raiseEnv * 0.82), 0, 1);
    const brow = clamp(Math.max(baseBrow, raiseEnv * 0.3), 0, 1);

    return {
      hipOffset,
      rot,
      morphs: [blink, smile, baseSerious * (1 - raiseEnv * 0.8), baseMouth, brow],
    };
  }

  if (clipId === 'Sit_Idle') {
    const base = getPoseTargets('sit', hRatio);
    const rot: Partial<Record<number, [number, number, number]>> = { ...base.rot };
    const breath = Math.sin(tau);
    const look = Math.sin(tau);

    const hipOffset: [number, number, number] = [
      base.hipOffset.x,
      base.hipOffset.y + breath * 0.0028 * hRatio,
      base.hipOffset.z,
    ];

    addRot(rot, BONE_IDX.Spine, breath * 0.015, 0, 0);
    addRot(rot, BONE_IDX.Spine1, breath * 0.02, look * 0.02, 0);
    addRot(rot, BONE_IDX.Neck, -breath * 0.01, look * 0.04, 0);
    addRot(rot, BONE_IDX.Head, -breath * 0.012, look * 0.095, Math.sin(tau * 2) * 0.016);
    addRot(rot, BONE_IDX.LeftShoulder, 0, 0, -breath * 0.018);
    addRot(rot, BONE_IDX.RightShoulder, 0, 0, breath * 0.018);
    addRot(rot, BONE_IDX.LeftForeArm, breath * 0.025, 0, 0);
    addRot(rot, BONE_IDX.RightForeArm, breath * 0.025, 0, 0);

    const blink = Math.max(baseBlink, pulseBell(u, 0.78, 0.045));
    return {
      hipOffset,
      rot,
      morphs: [blink, baseSmile, baseSerious, baseMouth, baseBrow],
    };
  }

  // Talk_Express (3.2s seamless loop)
  const base = getPoseTargets('relaxed', hRatio);
  const rot: Partial<Record<number, [number, number, number]>> = { ...base.rot };
  const gesture = smoothWindow(u, 0.06, 0.94, 0.16);
  const emphasis = Math.sin(tau * 2);
  const nod = Math.sin(tau * 3);

  const hipOffset: [number, number, number] = [
    Math.sin(tau) * 0.008,
    base.hipOffset.y + Math.sin(tau * 2) * 0.003 * hRatio,
    0,
  ];

  addRot(rot, BONE_IDX.Spine, gesture * 0.03 + emphasis * 0.015, emphasis * 0.035, 0);
  addRot(rot, BONE_IDX.Spine1, emphasis * 0.02, -emphasis * 0.025, 0);
  addRot(rot, BONE_IDX.Neck, nod * 0.025, Math.sin(tau) * 0.04, 0);
  addRot(rot, BONE_IDX.Head, nod * 0.065, Math.sin(tau) * 0.085, emphasis * 0.045);

  // Expressive conversational forearms & hands
  rot[BONE_IDX.LeftArm] = [
    0.05 - gesture * 0.28 + emphasis * 0.06,
    0.04 + gesture * 0.12,
    -0.34 + gesture * 0.08,
  ];
  rot[BONE_IDX.LeftForeArm] = [
    -0.2 - gesture * 0.85 - Math.max(0, emphasis) * 0.22,
    gesture * 0.2,
    -0.05 - gesture * 0.1,
  ];
  rot[BONE_IDX.LeftHand] = [emphasis * 0.12, 0.08 * gesture, 0.08 * gesture];

  rot[BONE_IDX.RightArm] = [
    0.03 - gesture * 0.24 - emphasis * 0.07,
    -0.04 - gesture * 0.12,
    0.34 - gesture * 0.08,
  ];
  rot[BONE_IDX.RightForeArm] = [
    -0.18 - gesture * 0.78 - Math.max(0, -emphasis) * 0.24,
    -gesture * 0.2,
    0.05 + gesture * 0.1,
  ];
  rot[BONE_IDX.RightHand] = [-emphasis * 0.14, -0.08 * gesture, -0.08 * gesture];

  // Rhythmic speech syllables + natural blink & expressive brow emphasis
  const syllableWave =
    Math.max(0, Math.sin(tau * 5)) * 0.55 +
    Math.max(0, Math.sin(tau * 8 + 0.9)) * 0.3;
  const mouthOpen = clamp(gesture * syllableWave * 0.88, 0, 0.82);
  const smile = clamp(Math.max(baseSmile, 0.24 + gesture * 0.16), 0, 1);
  const brow = clamp(Math.max(baseBrow, gesture * (0.2 + Math.max(0, emphasis) * 0.28)), 0, 1);
  const blink = Math.max(baseBlink, pulseBell(u, 0.62, 0.045));

  return {
    hipOffset,
    rot,
    morphs: [blink, smile, baseSerious * 0.35, mouthOpen, brow],
  };
}

/**
 * Samples and bakes selected animation clips into glTF 2.0 compliant typed arrays:
 * - Strictly increasing keyframe timestamps [0 .. duration]
 * - Hips local translation (bindPos + hipOffset)
 * - Hemisphere-continuous unit quaternions [x, y, z, w] for every animated bone
 * - Packed 5-channel facial morph weights [Blink, Smile, Serious, MouthOpen, BrowUp]
 */
export function buildGltfAnimationClipsData(
  clipIds: ReadonlyArray<AnimationClipId>,
  bindPositions: ReadonlyArray<THREE.Vector3>,
  hRatio: number,
  baseMorphs: MorphWeights
): BakedAnimationClipData[] {
  const uniqueIds = Array.from(new Set(clipIds)).filter((id) => id in ANIMATION_CLIP_MAP);
  const tmpEuler = new THREE.Euler();
  const tmpQuat = new THREE.Quaternion();
  const hipBind = bindPositions[BONE_IDX.Hips] ?? new THREE.Vector3(0, 0.92 * hRatio, 0);

  return uniqueIds.map((clipId) => {
    const meta = ANIMATION_CLIP_MAP[clipId];
    const stepCount = Math.max(12, Math.round(meta.duration * meta.fps));
    const frameCount = stepCount + 1;
    const times = new Float32Array(frameCount);
    const frames: EvaluatedClipFrame[] = [];

    for (let f = 0; f < frameCount; f++) {
      const t = f === stepCount ? meta.duration : (f / stepCount) * meta.duration;
      times[f] = t;
      // Exact loop closure: final keyframe equals frame 0
      frames.push(
        evaluateAvatarAnimationClip(clipId, f === stepCount ? 0 : t, hRatio, baseMorphs)
      );
    }

    const hipTranslations = new Float32Array(frameCount * 3);
    const morphWeights = new Float32Array(frameCount * 5);

    // Collect every bone index that has any rotation entry across the clip
    const activeBones = new Set<number>();
    for (let f = 0; f < frameCount; f++) {
      const fr = frames[f];
      hipTranslations[f * 3] = hipBind.x + fr.hipOffset[0];
      hipTranslations[f * 3 + 1] = hipBind.y + fr.hipOffset[1];
      hipTranslations[f * 3 + 2] = hipBind.z + fr.hipOffset[2];

      morphWeights[f * 5] = clamp(fr.morphs[0], 0, 1);
      morphWeights[f * 5 + 1] = clamp(fr.morphs[1], 0, 1);
      morphWeights[f * 5 + 2] = clamp(fr.morphs[2], 0, 1);
      morphWeights[f * 5 + 3] = clamp(fr.morphs[3], 0, 1);
      morphWeights[f * 5 + 4] = clamp(fr.morphs[4], 0, 1);

      for (const k of Object.keys(fr.rot)) {
        activeBones.add(Number(k));
      }
    }

    const sortedBones = Array.from(activeBones).sort((a, b) => a - b);
    const boneRotations: Array<{ boneIndex: number; values: Float32Array }> = [];

    for (const boneIndex of sortedBones) {
      const values = new Float32Array(frameCount * 4);
      let prevX = 0;
      let prevY = 0;
      let prevZ = 0;
      let prevW = 1;

      for (let f = 0; f < frameCount; f++) {
        const r = frames[f].rot[boneIndex];
        if (r) {
          tmpEuler.set(r[0], r[1], r[2], 'XYZ');
          tmpQuat.setFromEuler(tmpEuler).normalize();
        } else {
          tmpQuat.set(0, 0, 0, 1);
        }

        let qx = tmpQuat.x;
        let qy = tmpQuat.y;
        let qz = tmpQuat.z;
        let qw = tmpQuat.w;

        // Enforce hemisphere continuity so glTF LINEAR nlerp takes the shortest arc
        if (f > 0 && qx * prevX + qy * prevY + qz * prevZ + qw * prevW < 0) {
          qx = -qx;
          qy = -qy;
          qz = -qz;
          qw = -qw;
        }

        values[f * 4] = qx;
        values[f * 4 + 1] = qy;
        values[f * 4 + 2] = qz;
        values[f * 4 + 3] = qw;

        prevX = qx;
        prevY = qy;
        prevZ = qz;
        prevW = qw;
      }

      boneRotations.push({ boneIndex, values });
    }

    return {
      name: clipId,
      duration: meta.duration,
      times,
      hipTranslations,
      boneRotations,
      morphWeights,
    };
  });
}
