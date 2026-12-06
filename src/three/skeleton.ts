import * as THREE from 'three';
import { BONE_IDX, type BoneDef, type PoseName } from '../types/avatar';
import { smoothstep } from '../utils/math';
import type { SkinWeightPair } from './geometryUtils';

export interface HumanoidSkeletonResult {
  bones: THREE.Bone[];
  boneDefs: BoneDef[];
  boneInverses: THREE.Matrix4[];
  skeleton: THREE.Skeleton;
  aPoseRad: number;
}

export interface PoseTarget {
  rot: Partial<Record<number, [number, number, number]>>;
  hipOffset: THREE.Vector3;
}

/**
 * Kerangka tulang humanoid 22-bone skala real meter 1:1 (konvensi Mixamo / Blender).
 */
export function createHumanoidSkeleton(hRatio: number, wFactor: number): HumanoidSkeletonResult {
  const shoulderX = 0.168 * wFactor;
  const shoulderY = 1.348 * hRatio;
  const aPoseRad = 0.54;
  const upperArmL = 0.285 * hRatio;
  const foreArmL = 0.252 * hRatio;

  const elbowX = shoulderX + Math.sin(aPoseRad) * upperArmL;
  const elbowY = shoulderY - Math.cos(aPoseRad) * upperArmL;
  const wristX = elbowX + Math.sin(aPoseRad) * foreArmL;
  const wristY = elbowY - Math.cos(aPoseRad) * foreArmL;

  const hipX = 0.082 * wFactor;

  const boneDefs: BoneDef[] = [
    { name: 'Hips', parent: -1, pos: new THREE.Vector3(0, 0.92 * hRatio, 0) },
    { name: 'Spine', parent: 0, pos: new THREE.Vector3(0, 1.035 * hRatio, 0) },
    { name: 'Spine1', parent: 1, pos: new THREE.Vector3(0, 1.17 * hRatio, 0) },
    { name: 'Spine2', parent: 2, pos: new THREE.Vector3(0, 1.305 * hRatio, 0) },
    { name: 'Neck', parent: 3, pos: new THREE.Vector3(0, 1.43 * hRatio, 0.002) },
    { name: 'Head', parent: 4, pos: new THREE.Vector3(0, 1.505 * hRatio, 0.01) },

    { name: 'LeftShoulder', parent: 3, pos: new THREE.Vector3(0.062 * wFactor, 1.358 * hRatio, 0) },
    { name: 'LeftArm', parent: 6, pos: new THREE.Vector3(shoulderX, shoulderY, -0.004) },
    { name: 'LeftForeArm', parent: 7, pos: new THREE.Vector3(elbowX, elbowY, -0.008) },
    { name: 'LeftHand', parent: 8, pos: new THREE.Vector3(wristX, wristY, -0.002) },

    { name: 'RightShoulder', parent: 3, pos: new THREE.Vector3(-0.062 * wFactor, 1.358 * hRatio, 0) },
    { name: 'RightArm', parent: 10, pos: new THREE.Vector3(-shoulderX, shoulderY, -0.004) },
    { name: 'RightForeArm', parent: 11, pos: new THREE.Vector3(-elbowX, elbowY, -0.008) },
    { name: 'RightHand', parent: 12, pos: new THREE.Vector3(-wristX, wristY, -0.002) },

    { name: 'LeftUpLeg', parent: 0, pos: new THREE.Vector3(hipX, 0.88 * hRatio, 0) },
    { name: 'LeftLeg', parent: 14, pos: new THREE.Vector3(hipX + 0.012, 0.485 * hRatio, 0.006) },
    { name: 'LeftFoot', parent: 15, pos: new THREE.Vector3(hipX + 0.016, 0.082 * hRatio, -0.006) },
    { name: 'LeftToeBase', parent: 16, pos: new THREE.Vector3(hipX + 0.016, 0.025 * hRatio, 0.105) },

    { name: 'RightUpLeg', parent: 0, pos: new THREE.Vector3(-hipX, 0.88 * hRatio, 0) },
    { name: 'RightLeg', parent: 18, pos: new THREE.Vector3(-hipX - 0.012, 0.485 * hRatio, 0.006) },
    { name: 'RightFoot', parent: 19, pos: new THREE.Vector3(-hipX - 0.016, 0.082 * hRatio, -0.006) },
    { name: 'RightToeBase', parent: 20, pos: new THREE.Vector3(-hipX - 0.016, 0.025 * hRatio, 0.105) },
  ];

  const bones = boneDefs.map((def) => {
    const b = new THREE.Bone();
    b.name = def.name;
    return b;
  });

  for (let i = 0; i < boneDefs.length; i++) {
    const def = boneDefs[i];
    if (def.parent >= 0) {
      bones[def.parent].add(bones[i]);
      bones[i].position.copy(def.pos).sub(boneDefs[def.parent].pos);
    } else {
      bones[i].position.copy(def.pos);
    }
  }

  const boneInverses = boneDefs.map((def) => {
    const m = new THREE.Matrix4();
    m.makeTranslation(-def.pos.x, -def.pos.y, -def.pos.z);
    return m;
  });

  const skeleton = new THREE.Skeleton(bones, boneInverses);
  return { bones, boneDefs, boneInverses, skeleton, aPoseRad };
}

export function computeTorsoWeights(
  x: number,
  y: number,
  _z: number,
  hRatio: number,
  wFactor: number
): SkinWeightPair[] {
  const yHips = 0.92 * hRatio;
  const ySpine = 1.035 * hRatio;
  const ySpine1 = 1.17 * hRatio;
  const ySpine2 = 1.305 * hRatio;
  const yNeck = 1.43 * hRatio;

  let weights: SkinWeightPair[] = [];
  if (y <= ySpine) {
    const t = smoothstep(yHips, ySpine, y);
    weights = [
      [BONE_IDX.Hips, 1 - t],
      [BONE_IDX.Spine, t],
    ];
  } else if (y <= ySpine1) {
    const t = smoothstep(ySpine, ySpine1, y);
    weights = [
      [BONE_IDX.Spine, 1 - t],
      [BONE_IDX.Spine1, t],
    ];
  } else if (y <= ySpine2) {
    const t = smoothstep(ySpine1, ySpine2, y);
    weights = [
      [BONE_IDX.Spine1, 1 - t],
      [BONE_IDX.Spine2, t],
    ];
  } else {
    const t = smoothstep(ySpine2, yNeck, y);
    weights = [
      [BONE_IDX.Spine2, 1 - t * 0.5],
      [BONE_IDX.Neck, t * 0.5],
    ];
  }

  const absX = Math.abs(x);
  if (absX > 0.11 * wFactor && y > 1.24 * hRatio) {
    const tLat =
      smoothstep(0.11 * wFactor, 0.175 * wFactor, absX) *
      smoothstep(1.24 * hRatio, 1.35 * hRatio, y) *
      0.55;
    const shBone = x >= 0 ? BONE_IDX.LeftShoulder : BONE_IDX.RightShoulder;
    weights = weights.map(([b, w]) => [b, w * (1 - tLat)]);
    weights.push([shBone, tLat]);
  }
  return weights;
}

export function getPoseTargets(poseName: PoseName, hRatio: number): PoseTarget {
  const rot: Partial<Record<number, [number, number, number]>> = {};
  const hipOffset = new THREE.Vector3(0, 0, 0);

  if (poseName === 'relaxed') {
    rot[BONE_IDX.Spine] = [0.02, 0.0, 0.0];
    rot[BONE_IDX.Spine1] = [-0.02, 0.02, 0.0];
    rot[BONE_IDX.Head] = [0.02, -0.04, 0.02];
    rot[BONE_IDX.LeftShoulder] = [0.0, 0.0, -0.06];
    rot[BONE_IDX.RightShoulder] = [0.0, 0.0, 0.06];
    rot[BONE_IDX.LeftArm] = [0.05, 0.04, -0.34];
    rot[BONE_IDX.RightArm] = [0.03, -0.04, 0.34];
    rot[BONE_IDX.LeftForeArm] = [-0.2, 0.0, -0.05];
    rot[BONE_IDX.RightForeArm] = [-0.18, 0.0, 0.05];
    rot[BONE_IDX.LeftUpLeg] = [-0.03, 0.03, 0.02];
    rot[BONE_IDX.RightUpLeg] = [0.02, -0.03, -0.02];
    rot[BONE_IDX.LeftLeg] = [0.05, 0.0, 0.0];
  } else if (poseName === 'cafe') {
    rot[BONE_IDX.Spine] = [0.04, -0.06, 0.0];
    rot[BONE_IDX.Spine1] = [0.04, -0.05, 0.0];
    rot[BONE_IDX.Head] = [-0.04, 0.14, -0.04];
    rot[BONE_IDX.LeftShoulder] = [0.04, 0.05, -0.04];
    rot[BONE_IDX.LeftArm] = [-0.28, 0.16, -0.32];
    rot[BONE_IDX.LeftForeArm] = [-1.18, 0.25, -0.18];
    rot[BONE_IDX.LeftHand] = [0.08, 0.12, 0.05];
    rot[BONE_IDX.RightShoulder] = [0.02, 0.0, 0.05];
    rot[BONE_IDX.RightArm] = [0.06, -0.05, 0.32];
    rot[BONE_IDX.RightForeArm] = [-0.36, 0.0, 0.12];
    rot[BONE_IDX.LeftUpLeg] = [-0.05, 0.04, 0.02];
    rot[BONE_IDX.RightUpLeg] = [0.03, -0.04, -0.02];
    rot[BONE_IDX.LeftLeg] = [0.08, 0.0, 0.0];
  } else if (poseName === 'sit') {
    hipOffset.set(0, -0.362 * hRatio, -0.06);
    rot[BONE_IDX.Hips] = [-0.16, 0.0, 0.0];
    rot[BONE_IDX.Spine] = [0.14, 0.0, 0.0];
    rot[BONE_IDX.Spine1] = [0.02, 0.0, 0.0];
    rot[BONE_IDX.Head] = [-0.04, 0.03, 0.0];
    rot[BONE_IDX.LeftShoulder] = [0.0, 0.0, -0.05];
    rot[BONE_IDX.RightShoulder] = [0.0, 0.0, 0.05];
    rot[BONE_IDX.LeftArm] = [-0.286, -0.022, -0.378];
    rot[BONE_IDX.RightArm] = [-0.286, 0.022, 0.378];
    rot[BONE_IDX.LeftForeArm] = [-0.933, -1.408, -0.642];
    rot[BONE_IDX.RightForeArm] = [-0.933, 1.408, 0.642];
    rot[BONE_IDX.LeftUpLeg] = [-1.24, 0.06, 0.05];
    rot[BONE_IDX.RightUpLeg] = [-1.24, -0.06, -0.05];
    rot[BONE_IDX.LeftLeg] = [1.4, 0.0, 0.0];
    rot[BONE_IDX.RightLeg] = [1.4, 0.0, 0.0];
    rot[BONE_IDX.LeftFoot] = [0.02, 0.0, 0.0];
    rot[BONE_IDX.RightFoot] = [0.02, 0.0, 0.0];
  }

  return { rot, hipOffset };
}
