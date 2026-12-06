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

function softPos(x: number, k = 0.18): number {
  return 0.5 * (x + Math.sqrt(x * x + k * k)) - 0.5 * k;
}

// Bind-pose bilateral arm orthonormal bases (matches A-pose tilt aPoseRad = 0.54 in skeleton.ts)
const ARM_APOSE_RAD = 0.54;
const ARM_BASIS = {
  1: (() => {
    const uBind = new THREE.Vector3(Math.sin(ARM_APOSE_RAD), -Math.cos(ARM_APOSE_RAD), 0).normalize();
    const pBind = new THREE.Vector3(-Math.cos(ARM_APOSE_RAD), -Math.sin(ARM_APOSE_RAD), 0).normalize();
    const tBind = new THREE.Vector3().crossVectors(uBind, pBind).normalize();
    const mBindT = new THREE.Matrix4().makeBasis(uBind, pBind, tBind).transpose();
    return { uBind, pBind, tBind, mBindT };
  })(),
  [-1]: (() => {
    const uBind = new THREE.Vector3(-Math.sin(ARM_APOSE_RAD), -Math.cos(ARM_APOSE_RAD), 0).normalize();
    const pBind = new THREE.Vector3(Math.cos(ARM_APOSE_RAD), -Math.sin(ARM_APOSE_RAD), 0).normalize();
    const tBind = new THREE.Vector3().crossVectors(uBind, pBind).normalize();
    const mBindT = new THREE.Matrix4().makeBasis(uBind, pBind, tBind).transpose();
    return { uBind, pBind, tBind, mBindT };
  })(),
} as const;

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

/**
 * Bilateral shortest-arc quaternion arm solver:
 * Keeps shoulders plump, elbows smooth, and wrists anatomically straight (zero candy-wrapper twist!),
 * placing all forearm pronation/supination naturally in the upper arm & forearm bones.
 */
function solveNaturalArmPose(
  side: 1 | -1,
  armBase: [number, number, number],
  foreBase: [number, number, number],
  upperX: number,
  upperY: number,
  upperZ: number,
  extRad: number,
  foreX: number,
  foreY: number,
  foreZ: number,
  palmX: number,
  palmY: number,
  palmZ: number,
  blendEnv: number,
  wristRadUlnRad = 0
): {
  arm: [number, number, number];
  foreArm: [number, number, number];
  hand: [number, number, number];
} {
  const basis = ARM_BASIS[side];
  _wQArmBase.setFromEuler(_wEuler.set(armBase[0], armBase[1], armBase[2], 'XYZ'));
  _wQForeBase.setFromEuler(_wEuler.set(foreBase[0], foreBase[1], foreBase[2], 'XYZ'));

  _wUpper.set(upperX, upperY, upperZ).normalize();
  _wQArmTarget.setFromUnitVectors(basis.uBind, _wUpper);
  if (Math.abs(extRad) > 1e-5) {
    _wQArmExt.setFromAxisAngle(_wUpper, extRad);
    _wQArmTarget.premultiply(_wQArmExt);
  }

  _wU.set(foreX, foreY, foreZ).normalize();
  _wP.set(palmX, palmY, palmZ).normalize();
  _wT.crossVectors(_wU, _wP).normalize();
  _wP.crossVectors(_wT, _wU).normalize();

  _wMatTarg.makeBasis(_wU, _wP, _wT);
  _wMatRot.multiplyMatrices(_wMatTarg, basis.mBindT);
  _wQForeWorld.setFromRotationMatrix(_wMatRot);
  _wQForeLocal.copy(_wQArmTarget).invert().multiply(_wQForeWorld);

  _wQArm.copy(_wQArmBase).slerp(_wQArmTarget, blendEnv);
  _wQFore.copy(_wQForeBase).slerp(_wQForeLocal, blendEnv);

  // Keep wrist anatomically straight (ZERO twist!) with only subtle radial-ulnar follow-through in the palm plane
  _wQHand.setFromAxisAngle(basis.pBind, wristRadUlnRad);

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
    const breathLag = Math.sin(tau - 0.35);
    const breath2 = Math.sin(tau * 2);
    const sway = Math.sin(tau);

    const hipOffset: [number, number, number] = [
      sway * 0.0055,
      base.hipOffset.y + breath * 0.0038 * hRatio,
      0,
    ];

    addRot(rot, BONE_IDX.Hips, 0, sway * 0.016, sway * -0.011);
    addRot(rot, BONE_IDX.Spine, breath * 0.012, sway * 0.01, 0);
    addRot(rot, BONE_IDX.Spine1, breath * 0.019, 0, 0);
    addRot(rot, BONE_IDX.Spine2, breath * 0.013, 0, 0);
    addRot(rot, BONE_IDX.Neck, -breath * 0.01, Math.sin(tau + 0.5) * 0.025, 0);
    addRot(rot, BONE_IDX.Head, -breath * 0.014, Math.sin(tau + 0.7) * 0.045, Math.sin(tau) * 0.014);
    addRot(rot, BONE_IDX.LeftShoulder, 0, 0, -breath * 0.02);
    addRot(rot, BONE_IDX.RightShoulder, 0, 0, breath * 0.02);
    addRot(rot, BONE_IDX.LeftArm, breath2 * 0.01, 0, -breath * 0.016);
    addRot(rot, BONE_IDX.RightArm, -breath2 * 0.01, 0, breath * 0.016);
    addRot(rot, BONE_IDX.LeftForeArm, breathLag * 0.02, 0, 0);
    addRot(rot, BONE_IDX.RightForeArm, breathLag * 0.02, 0, 0);
    // Subtle phase-lagged straight-wrist breathing relaxation
    rot[BONE_IDX.LeftHand] = [0, 0, breathLag * 0.025];
    rot[BONE_IDX.RightHand] = [0, 0, -breathLag * 0.025];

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
    // Natural pendulum lag on elbows & wrists (~20deg phase delay behind shoulder swing)
    const armLag = Math.sin(tau - 0.34);
    const wristLag = Math.sin(tau - 0.62);
    const doubleBob = Math.cos(tau * 2);

    // Subtle natural vertical hip bounce (2 smooth steps per cycle) & lateral weight shift
    const hipOffset: [number, number, number] = [
      s * 0.016,
      (-0.015 + (1 - doubleBob) * 0.013) * hRatio,
      0,
    ];

    // Smooth pelvis counter-rotation, thoracic counter-twist & gentle forward walking poise
    rot[BONE_IDX.Hips] = [0.032, s * 0.078, -s * 0.036];
    rot[BONE_IDX.Spine] = [0.026, -s * 0.048, s * 0.024];
    rot[BONE_IDX.Spine1] = [0.022, -s * 0.05, s * 0.014];
    rot[BONE_IDX.Spine2] = [0.014, -s * 0.036, 0];
    rot[BONE_IDX.Neck] = [-0.026, s * 0.028, 0];
    rot[BONE_IDX.Head] = [-0.02, s * 0.032, -s * 0.012];

    // Arms swing smoothly in opposition to legs using C1 softPos elbow bend + relaxed pendulum wrist lag
    rot[BONE_IDX.LeftShoulder] = [0, -s * 0.036, -0.055];
    rot[BONE_IDX.RightShoulder] = [0, s * 0.036, 0.055];
    rot[BONE_IDX.LeftArm] = [s * 0.31 + 0.04, 0.03 + s * 0.035, -0.365];
    rot[BONE_IDX.RightArm] = [-s * 0.31 + 0.04, -0.03 - s * 0.035, 0.365];
    rot[BONE_IDX.LeftForeArm] = [-0.22 - softPos(-armLag, 0.24) * 0.36, 0, -0.04];
    rot[BONE_IDX.RightForeArm] = [-0.22 - softPos(armLag, 0.24) * 0.36, 0, 0.04];
    // Straight unbroken wrists with gentle natural pendulum follow-through
    rot[BONE_IDX.LeftHand] = [wristLag * 0.06, 0, -0.02];
    rot[BONE_IDX.RightHand] = [-wristLag * 0.06, 0, 0.02];

    // Smooth C1 leg stride: forward swing when -s > 0 (left) / s > 0 (right), zero mechanical corner kinks!
    const leftHipPitch = -s * 0.42 - 0.035;
    const rightHipPitch = s * 0.42 - 0.035;
    // Knee flexion peaks cleanly in mid-swing without sharp zero-crossing snaps
    const leftKnee = 0.07 + softPos(c, 0.22) * 0.62 + softPos(-s, 0.24) * 0.1;
    const rightKnee = 0.07 + softPos(-c, 0.22) * 0.62 + softPos(s, 0.24) * 0.1;

    // Smooth heel-strike dorsiflexion -> flat stance -> soft push-off plantarflexion
    const leftAnkle = -leftHipPitch * 0.26 - leftKnee * 0.28 + softPos(s, 0.22) * 0.17;
    const rightAnkle = -rightHipPitch * 0.26 - rightKnee * 0.28 + softPos(-s, 0.22) * 0.17;
    const leftToe = softPos(s, 0.22) * 0.22;
    const rightToe = softPos(-s, 0.22) * 0.22;

    rot[BONE_IDX.LeftUpLeg] = [leftHipPitch, 0.02, 0.014];
    rot[BONE_IDX.LeftLeg] = [leftKnee, 0, 0];
    rot[BONE_IDX.LeftFoot] = [leftAnkle, 0, 0];
    rot[BONE_IDX.LeftToeBase] = [leftToe, 0, 0];

    rot[BONE_IDX.RightUpLeg] = [rightHipPitch, -0.02, -0.014];
    rot[BONE_IDX.RightLeg] = [rightKnee, 0, 0];
    rot[BONE_IDX.RightFoot] = [rightAnkle, 0, 0];
    rot[BONE_IDX.RightToeBase] = [rightToe, 0, 0];

    const blink = Math.max(baseBlink, pulseBell(u, 0.72, 0.05));
    return {
      hipOffset,
      rot,
      morphs: [blink, baseSmile, Math.max(baseSerious, 0.12), baseMouth, baseBrow],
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
    const solved = solveNaturalArmPose(
      -1,
      armBase,
      foreBase,
      -0.48 + waveOsc * 0.045,
      -0.62,
      0.62,
      0.14,
      -0.17 + waveOsc * 0.22,
      0.89,
      0.42,
      0.2,
      -0.15,
      0.96,
      raiseEnv,
      waveOsc * 0.1
    );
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
    const relaxed = getPoseTargets('relaxed', hRatio);
    const rot: Partial<Record<number, [number, number, number]>> = { ...base.rot };
    const breath = Math.sin(tau);
    const breathLag = Math.sin(tau - 0.3);
    const look = Math.sin(tau);
    const lookLag = Math.sin(tau - 0.28);

    const hipOffset: [number, number, number] = [
      base.hipOffset.x + look * 0.004,
      base.hipOffset.y + breath * 0.0028 * hRatio,
      base.hipOffset.z,
    ];

    addRot(rot, BONE_IDX.Spine, breath * 0.015, look * 0.012, look * 0.008);
    addRot(rot, BONE_IDX.Spine1, breath * 0.02, look * 0.022, 0);
    addRot(rot, BONE_IDX.Neck, -breath * 0.01, look * 0.036, 0);
    addRot(rot, BONE_IDX.Head, -breath * 0.014, lookLag * 0.09, Math.sin(tau * 2) * 0.015);
    addRot(rot, BONE_IDX.LeftShoulder, 0, 0, -breath * 0.016);
    addRot(rot, BONE_IDX.RightShoulder, 0, 0, breath * 0.016);

    // Grounded natural sitting arms: elbows relaxed at sides, hands resting softly palm-down over thighs
    // with zero wrist twist and gentle breathing lift!
    const lSit = solveNaturalArmPose(
      1,
      relaxed.rot[BONE_IDX.LeftArm] ?? [0.05, 0.04, -0.34],
      relaxed.rot[BONE_IDX.LeftForeArm] ?? [-0.2, 0, -0.05],
      0.16,
      -0.94,
      0.28,
      -0.08,
      -0.28,
      -0.38 + breathLag * 0.025,
      0.88,
      -0.45,
      -0.84,
      -0.28,
      1.0,
      breathLag * 0.02
    );
    const rSit = solveNaturalArmPose(
      -1,
      relaxed.rot[BONE_IDX.RightArm] ?? [0.03, -0.04, 0.34],
      relaxed.rot[BONE_IDX.RightForeArm] ?? [-0.18, 0, 0.05],
      -0.16,
      -0.94,
      0.28,
      0.08,
      0.28,
      -0.38 + breathLag * 0.025,
      0.88,
      0.45,
      -0.84,
      -0.28,
      1.0,
      -breathLag * 0.02
    );
    rot[BONE_IDX.LeftArm] = lSit.arm;
    rot[BONE_IDX.LeftForeArm] = lSit.foreArm;
    rot[BONE_IDX.LeftHand] = lSit.hand;
    rot[BONE_IDX.RightArm] = rSit.arm;
    rot[BONE_IDX.RightForeArm] = rSit.foreArm;
    rot[BONE_IDX.RightHand] = rSit.hand;

    const blink = Math.max(baseBlink, pulseBell(u, 0.78, 0.045));
    return {
      hipOffset,
      rot,
      morphs: [blink, baseSmile, baseSerious, baseMouth, baseBrow],
    };
  }

  // Talk_Express (3.2s seamless loop) — open, warm conversational gestures with straight wrists
  const base = getPoseTargets('relaxed', hRatio);
  const rot: Partial<Record<number, [number, number, number]>> = { ...base.rot };
  const gesture = smoothWindow(u, 0.05, 0.95, 0.18);
  // Asymmetric conversational beats so left and right hands take turns leading naturally
  const beatL = Math.sin(tau * 2) * gesture;
  const beatR = Math.sin(tau * 2 - 0.95) * gesture;
  const emphasis = Math.sin(tau * 2);
  const nod = Math.sin(tau * 3 - 0.25);

  const hipOffset: [number, number, number] = [
    Math.sin(tau) * 0.008,
    base.hipOffset.y + Math.sin(tau * 2) * 0.0032 * hRatio,
    0,
  ];

  addRot(rot, BONE_IDX.Spine, gesture * 0.024 + emphasis * 0.012, emphasis * 0.032, Math.sin(tau) * 0.01);
  addRot(rot, BONE_IDX.Spine1, emphasis * 0.018, -emphasis * 0.022, 0);
  addRot(rot, BONE_IDX.Neck, nod * 0.024, Math.sin(tau) * 0.038, 0);
  addRot(rot, BONE_IDX.Head, nod * 0.058, Math.sin(tau - 0.2) * 0.075, emphasis * 0.038);
  rot[BONE_IDX.LeftShoulder] = [0, 0, -0.06 * (1 - gesture * 0.4)];
  rot[BONE_IDX.RightShoulder] = [0, 0, 0.06 * (1 - gesture * 0.4)];

  // Bilateral quaternion-solved conversational gestures at chest/solar-plexus height:
  // open palms tilted softly inward-upward, zero shoulder kink, zero wrist twist!
  const lTalk = solveNaturalArmPose(
    1,
    base.rot[BONE_IDX.LeftArm] ?? [0.05, 0.04, -0.34],
    base.rot[BONE_IDX.LeftForeArm] ?? [-0.2, 0, -0.05],
    0.28 + softPos(beatL, 0.25) * 0.05,
    -0.88,
    0.36 + beatL * 0.07,
    -0.12,
    0.04 + beatL * 0.16,
    0.28 + beatL * 0.18,
    0.92,
    -0.72,
    0.65,
    0.2,
    gesture,
    beatL * 0.07
  );
  const rTalk = solveNaturalArmPose(
    -1,
    base.rot[BONE_IDX.RightArm] ?? [0.03, -0.04, 0.34],
    base.rot[BONE_IDX.RightForeArm] ?? [-0.18, 0, 0.05],
    -0.28 - softPos(beatR, 0.25) * 0.05,
    -0.88,
    0.36 + beatR * 0.07,
    0.12,
    -0.04 - beatR * 0.16,
    0.26 + beatR * 0.18,
    0.92,
    0.72,
    0.65,
    0.2,
    gesture,
    -beatR * 0.07
  );
  rot[BONE_IDX.LeftArm] = lTalk.arm;
  rot[BONE_IDX.LeftForeArm] = lTalk.foreArm;
  rot[BONE_IDX.LeftHand] = lTalk.hand;
  rot[BONE_IDX.RightArm] = rTalk.arm;
  rot[BONE_IDX.RightForeArm] = rTalk.foreArm;
  rot[BONE_IDX.RightHand] = rTalk.hand;

  // Smooth C1 rhythmic speech syllables + natural blink & expressive brow emphasis
  const syllableWave =
    softPos(Math.sin(tau * 5), 0.16) * 0.54 +
    softPos(Math.sin(tau * 8 + 0.9), 0.16) * 0.28;
  const mouthOpen = clamp(gesture * syllableWave * 0.88, 0, 0.82);
  const smile = clamp(Math.max(baseSmile, 0.24 + gesture * 0.16), 0, 1);
  const brow = clamp(Math.max(baseBrow, gesture * (0.18 + softPos(emphasis, 0.22) * 0.28)), 0, 1);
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
