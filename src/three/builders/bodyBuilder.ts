import * as THREE from 'three';
import { BONE_IDX } from '../../types/avatar';
import { clamp, smoothstep } from '../../utils/math';
import {
  attachSkinWeights,
  createOrganicLoft,
  mergeSkinnedGeometries,
  remapUVsToRect,
  type SkinWeightPair,
} from '../geometryUtils';
import { computeTorsoWeights, type HumanoidSkeletonResult } from '../skeleton';

interface ArmBoneIndices {
  shoulder: number;
  arm: number;
  foreArm: number;
  hand: number;
}

export function buildOrganicHandGeometry(
  wristPos: THREE.Vector3,
  axisDir: THREE.Vector3,
  side: number,
  hRatio: number,
  wFactor: number,
  armBones: ArmBoneIndices
): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  const down = axisDir.clone().normalize();
  const fwd = new THREE.Vector3(0, 0, 1);
  const palmNormal = new THREE.Vector3().crossVectors(fwd, down).normalize();
  if (palmNormal.x * side < 0) palmNormal.negate();
  const palmWidthDir = new THREE.Vector3().crossVectors(down, palmNormal).normalize();
  if (palmWidthDir.z < 0) palmWidthDir.negate();

  const palmLen = 0.076 * hRatio;
  const palmDefs = [
    { t: 0.0, rx: 0.025 * wFactor, rz: 0.018 * wFactor },
    { t: 0.25, rx: 0.032 * wFactor, rz: 0.019 * wFactor },
    { t: 0.62, rx: 0.035 * wFactor, rz: 0.016 * wFactor },
    { t: 0.9, rx: 0.034 * wFactor, rz: 0.013 * wFactor },
    { t: 0.98, rx: 0.029 * wFactor, rz: 0.009 * wFactor },
    { t: 1.02, rx: 0.018 * wFactor, rz: 0.005 * wFactor },
  ];
  const palmRings = palmDefs.map((pd) => ({
    center: wristPos.clone().addScaledVector(down, pd.t * palmLen),
    right: palmWidthDir,
    fwd: palmNormal,
    rx: pd.rx,
    rz: pd.rz,
  }));
  parts.push(createOrganicLoft(palmRings, 18, { capBottom: true, capTop: true }));

  const fingerSpecs = [
    { zOff: 0.0225, len: 0.07, r: 0.0068, curl: 0.018 },
    { zOff: 0.0075, len: 0.077, r: 0.007, curl: 0.022 },
    { zOff: -0.0075, len: 0.071, r: 0.0066, curl: 0.026 },
    { zOff: -0.021, len: 0.056, r: 0.0058, curl: 0.029 },
  ];
  for (const fs of fingerSpecs) {
    const base = wristPos
      .clone()
      .addScaledVector(down, palmLen * 0.88)
      .addScaledVector(palmWidthDir, fs.zOff * wFactor);
    const curlDir = palmNormal.clone().negate();
    const fRings = [];
    for (let s = 0; s <= 5; s++) {
      const t = s / 5;
      const curl = Math.pow(Math.max(0, (t - 0.1) / 0.9), 1.65) * fs.curl * hRatio;
      const p = base
        .clone()
        .addScaledVector(down, t * fs.len * hRatio)
        .addScaledVector(curlDir, curl);
      const rootBlend = s === 0 ? 0.82 : 1.0;
      const rad = fs.r * rootBlend * (1.0 - t * 0.36) * (s === 5 ? 0.45 : 1.0);
      fRings.push({ center: p, right: palmWidthDir, fwd: palmNormal, rx: rad, rz: rad * 0.92 });
    }
    parts.push(createOrganicLoft(fRings, 10, { capBottom: true, capTop: true }));
  }

  const thumbBase = wristPos
    .clone()
    .addScaledVector(down, palmLen * 0.24)
    .addScaledVector(palmWidthDir, 0.018 * wFactor)
    .addScaledVector(palmNormal, -0.002 * wFactor);
  const thumbPts: THREE.Vector3[] = [];
  for (let s = 0; s <= 5; s++) {
    const t = s / 5;
    const forwardArch = Math.sin(t * Math.PI * 0.65) * 0.018 * wFactor;
    const downDist = t * 0.062 * hRatio;
    const inwardCurl = (0.002 + Math.pow(t, 1.55) * 0.017) * hRatio;
    thumbPts.push(
      thumbBase
        .clone()
        .addScaledVector(palmWidthDir, forwardArch)
        .addScaledVector(down, downDist)
        .addScaledVector(palmNormal, -inwardCurl)
    );
  }
  const thumbRings = [];
  for (let s = 0; s <= 5; s++) {
    const t = s / 5;
    const prevP = thumbPts[Math.max(0, s - 1)];
    const nextP = thumbPts[Math.min(5, s + 1)];
    const tDir = nextP.clone().sub(prevP).normalize();
    const rightVec = new THREE.Vector3().crossVectors(tDir, palmNormal);
    if (rightVec.lengthSq() < 1e-6) rightVec.copy(palmWidthDir);
    else rightVec.normalize();
    if (rightVec.dot(palmWidthDir) < 0) rightVec.negate();
    const fwdVec = new THREE.Vector3().crossVectors(rightVec, tDir).normalize();
    const baseBulge = s === 0 ? 1.28 : s === 1 ? 1.08 : 1.0;
    const rad = 0.0086 * baseBulge * (1.0 - t * 0.36) * (s === 5 ? 0.48 : 1.0);
    thumbRings.push({
      center: thumbPts[s],
      right: rightVec,
      fwd: fwdVec,
      rx: rad,
      rz: rad * 0.92,
    });
  }
  parts.push(createOrganicLoft(thumbRings, 12, { capBottom: true, capTop: true }));

  for (const g of parts) {
    attachSkinWeights(g, (x, y, z) => {
      const dWrist = new THREE.Vector3(x, y, z).distanceTo(wristPos);
      const tHand = smoothstep(0.0, 0.028, dWrist);
      return [
        [armBones.hand, tHand],
        [armBones.foreArm, 1 - tHand],
      ];
    });
  }
  return parts;
}

export function buildMergedBodySkinGeometry(
  rig: HumanoidSkeletonResult,
  headCenter: THREE.Vector3,
  hRatio: number,
  wFactor: number,
  headSlimFactor: number,
  hasJacket: boolean
): THREE.BufferGeometry | null {
  const parts: THREE.BufferGeometry[] = [];
  const bones = rig.boneDefs;

  const neckRings = [
    { y: 1.32 * hRatio, rx: 0.148 * wFactor, rz: 0.088 * wFactor, zOff: 0.002 },
    { y: 1.375 * hRatio, rx: 0.124 * wFactor, rz: 0.075 * wFactor, zOff: 0.003 },
    { y: 1.406 * hRatio, rx: 0.067 * wFactor, rz: 0.055 * wFactor, zOff: 0.003 },
    { y: 1.438 * hRatio, rx: 0.049 * wFactor, rz: 0.048 * wFactor, zOff: 0.002 },
    { y: 1.478 * hRatio, rx: 0.046 * wFactor, rz: 0.046 * wFactor, zOff: 0.001 },
    { y: 1.518 * hRatio, rx: 0.048 * wFactor, rz: 0.047 * wFactor, zOff: 0.0 },
  ].map((r, idx) => ({
    center: new THREE.Vector3(0, r.y, r.zOff),
    rx: r.rx,
    rz: r.rz,
    shapeFn: (_theta: number, _v: number, sinT: number, cosT: number) => {
      let add = 0;
      if (idx === 3 && -cosT > 0.7) add += 0.003 * Math.pow(-cosT, 6);
      if (idx === 1 && -cosT > 0.3) add += 0.0035 * Math.sin(Math.abs(sinT) * Math.PI);
      return { rxMul: 1, rzMul: 1, radialAdd: add };
    },
  }));
  const neckMeshGeo = createOrganicLoft(neckRings, 32);
  attachSkinWeights(neckMeshGeo, (_x, y) => {
    const tHead = smoothstep(1.46 * hRatio, 1.52 * hRatio, y);
    const tNeck = smoothstep(1.37 * hRatio, 1.43 * hRatio, y) * (1 - tHead);
    const tChest = Math.max(0, 1 - tHead - tNeck);
    return [
      [BONE_IDX.Head, tHead],
      [BONE_IDX.Neck, tNeck],
      [BONE_IDX.Spine2, tChest],
    ];
  });
  parts.push(neckMeshGeo);

  [-1, 1].forEach((side) => {
    const earGeo = new THREE.SphereGeometry(0.017, 14, 12);
    earGeo.scale(0.42, 1.42, 0.8);
    earGeo.rotateY(side * -0.3);
    earGeo.rotateZ(side * -0.1);
    earGeo.translate(
      headCenter.x + side * 0.075 * (0.95 + 0.05 * headSlimFactor),
      headCenter.y - 0.012,
      headCenter.z - 0.008
    );
    attachSkinWeights(earGeo, () => [[BONE_IDX.Head, 1.0]]);
    parts.push(earGeo);
  });

  [1, -1].forEach((side) => {
    const isLeft = side === 1;
    const armBones: ArmBoneIndices = isLeft
      ? {
          shoulder: BONE_IDX.LeftShoulder,
          arm: BONE_IDX.LeftArm,
          foreArm: BONE_IDX.LeftForeArm,
          hand: BONE_IDX.LeftHand,
        }
      : {
          shoulder: BONE_IDX.RightShoulder,
          arm: BONE_IDX.RightArm,
          foreArm: BONE_IDX.RightForeArm,
          hand: BONE_IDX.RightHand,
        };

    const pShoulder = bones[armBones.arm].pos;
    const pElbow = bones[armBones.foreArm].pos;
    const pWrist = bones[armBones.hand].pos;

    const armDirUpper = pElbow.clone().sub(pShoulder).normalize();
    const armDirLower = pWrist.clone().sub(pElbow).normalize();

    if (!hasJacket) {
      const armStart = pShoulder.clone().lerp(pElbow, 0.06);
      const pts = [
        { p: armStart, rx: 0.041 * wFactor, rz: 0.04 * wFactor, dir: armDirUpper },
        {
          p: pShoulder.clone().lerp(pElbow, 0.28),
          rx: 0.04 * wFactor,
          rz: 0.039 * wFactor,
          dir: armDirUpper,
        },
        {
          p: pShoulder.clone().lerp(pElbow, 0.5),
          rx: 0.039 * wFactor,
          rz: 0.038 * wFactor,
          dir: armDirUpper,
        },
        {
          p: pShoulder.clone().lerp(pElbow, 0.72),
          rx: 0.037 * wFactor,
          rz: 0.036 * wFactor,
          dir: armDirUpper,
        },
        {
          p: pElbow,
          rx: 0.035 * wFactor,
          rz: 0.035 * wFactor,
          dir: armDirUpper.clone().add(armDirLower).normalize(),
        },
        {
          p: pElbow.clone().lerp(pWrist, 0.25),
          rx: 0.035 * wFactor,
          rz: 0.037 * wFactor,
          dir: armDirLower,
        },
        {
          p: pElbow.clone().lerp(pWrist, 0.65),
          rx: 0.026 * wFactor,
          rz: 0.031 * wFactor,
          dir: armDirLower,
        },
        { p: pWrist, rx: 0.018 * wFactor, rz: 0.025 * wFactor, dir: armDirLower },
      ];
      const fwdVec = new THREE.Vector3(0, 0, 1);
      const armRings = pts.map((item) => {
        const rAxis = new THREE.Vector3().crossVectors(fwdVec, item.dir).normalize();
        return { center: item.p, right: rAxis, fwd: fwdVec, rx: item.rx, rz: item.rz };
      });
      const armSkinGeo = createOrganicLoft(armRings, 20, { capBottom: true });
      const lowerLen = pElbow.distanceTo(pWrist);
      attachSkinWeights(armSkinGeo, (x, y, z) => {
        const v = new THREE.Vector3(x, y, z);
        const dFromSh = v.clone().sub(pShoulder).dot(armDirUpper);
        const dFromElbow = v.clone().sub(pElbow).dot(armDirLower);
        const tArmFromSh = smoothstep(-0.02, 0.05, dFromSh);
        const tFore = smoothstep(-0.045, 0.045, dFromElbow);
        const tHand = smoothstep(lowerLen - 0.03, lowerLen + 0.01, dFromElbow);
        const wSh = (1 - tArmFromSh) * 0.45;
        const wArm = (1 - wSh) * (1 - tFore);
        const wFore = (1 - wSh) * tFore * (1 - tHand);
        const wHand = (1 - wSh) * tFore * tHand;
        return [
          [armBones.shoulder, wSh],
          [armBones.arm, wArm],
          [armBones.foreArm, wFore],
          [armBones.hand, wHand],
        ];
      });
      parts.push(armSkinGeo);
    } else {
      const cuffStart = pElbow.clone().lerp(pWrist, 0.78);
      const fwdVec = new THREE.Vector3(0, 0, 1);
      const rAxis = new THREE.Vector3().crossVectors(fwdVec, armDirLower).normalize();
      const wristGeo = createOrganicLoft(
        [
          {
            center: cuffStart,
            right: rAxis,
            fwd: fwdVec,
            rx: 0.022 * wFactor,
            rz: 0.027 * wFactor,
          },
          { center: pWrist, right: rAxis, fwd: fwdVec, rx: 0.018 * wFactor, rz: 0.025 * wFactor },
        ],
        18
      );
      attachSkinWeights(wristGeo, (x, y, z) => {
        const dWrist = new THREE.Vector3(x, y, z).distanceTo(pWrist);
        const tFore = smoothstep(0.0, 0.035, dWrist);
        return [
          [armBones.foreArm, tFore],
          [armBones.hand, 1 - tFore],
        ];
      });
      parts.push(wristGeo);
    }

    const handParts = buildOrganicHandGeometry(pWrist, armDirLower, side, hRatio, wFactor, armBones);
    parts.push(...handParts);
  });

  return mergeSkinnedGeometries(parts);
}

export function buildMergedInnerShirtGeometry(
  rig: HumanoidSkeletonResult,
  hRatio: number,
  wFactor: number,
  hasJacket: boolean
): THREE.BufferGeometry | null {
  const parts: THREE.BufferGeometry[] = [];
  const bones = rig.boneDefs;

  const torsoProfile = [
    { y: 0.922, rx: 0.129, rz: 0.078, zOff: -0.001, drape: 0.0, rearEase: 0.0, quadEase: 0.0 },
    { y: 0.916, rx: 0.144, rz: 0.09, zOff: -0.001, drape: 0.0016, rearEase: 0.004, quadEase: 0.0045 },
    { y: 0.952, rx: 0.14, rz: 0.088, zOff: -0.0005, drape: 0.0012, rearEase: 0.003, quadEase: 0.003 },
    { y: 0.99, rx: 0.136, rz: 0.086, zOff: 0.0005, drape: 0.0008, rearEase: 0.0015, quadEase: 0.0015 },
    { y: 1.035, rx: 0.134, rz: 0.086, zOff: 0.001, drape: 0.0006, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.11, rx: 0.139, rz: 0.09, zOff: 0.0015, drape: 0.0, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.19, rx: 0.151, rz: 0.097, zOff: 0.002, drape: 0.0, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.265, rx: 0.16, rz: 0.098, zOff: 0.002, drape: 0.0, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.335, rx: 0.162, rz: 0.092, zOff: 0.002, drape: 0.0, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.358, rx: 0.152, rz: 0.087, zOff: 0.002, drape: 0.0, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.388, rx: 0.128, rz: 0.078, zOff: 0.002, drape: 0.0, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.409, rx: 0.064, rz: 0.055, zOff: 0.002, drape: 0.0, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.394, rx: 0.056, rz: 0.049, zOff: 0.002, drape: 0.0, rearEase: 0.0, quadEase: 0.0 },
  ];

  const torsoRings = torsoProfile.map((p) => ({
    center: new THREE.Vector3(0, p.y * hRatio, p.zOff * wFactor),
    rx: p.rx * wFactor,
    rz: p.rz * wFactor,
    shapeFn: (theta: number, _v: number, sinT: number, cosT: number) => {
      let add = 0;
      if (p.drape > 0) add += Math.sin(theta * 5.0 + 0.6) * p.drape;
      if (p.rearEase > 0 && cosT > 0) add += p.rearEase * cosT * cosT * wFactor;
      if (p.quadEase > 0) {
        const sin2T = 2 * sinT * cosT;
        add += p.quadEase * sin2T * sin2T * wFactor;
      }
      if (cosT > 0.7 && p.y > 1.05 && p.y < 1.35) add -= 0.004 * Math.pow(cosT, 4);
      return { rxMul: 1, rzMul: 1, radialAdd: add };
    },
  }));

  const torsoGeo = createOrganicLoft(torsoRings, 40);
  attachSkinWeights(torsoGeo, (x, y, z) => computeTorsoWeights(x, y, z, hRatio, wFactor));
  parts.push(torsoGeo);

  const collarGeo = new THREE.TorusGeometry(0.065 * wFactor, 0.0072, 12, 36);
  collarGeo.rotateX(Math.PI / 2 + 0.08);
  collarGeo.scale(1.0, 1.0, 0.87);
  collarGeo.translate(0, 1.409 * hRatio, 0.003);
  remapUVsToRect(collarGeo, 0.02, 0.16, 0.5, 0.76);
  attachSkinWeights(collarGeo, () => [
    [BONE_IDX.Spine2, 0.72],
    [BONE_IDX.Neck, 0.28],
  ]);
  parts.push(collarGeo);

  if (!hasJacket) {
    [1, -1].forEach((side) => {
      const isLeft = side === 1;
      const armIdx = isLeft ? BONE_IDX.LeftArm : BONE_IDX.RightArm;
      const shIdx = isLeft ? BONE_IDX.LeftShoulder : BONE_IDX.RightShoulder;
      const pShoulder = bones[armIdx].pos;
      const pElbow = bones[isLeft ? BONE_IDX.LeftForeArm : BONE_IDX.RightForeArm].pos;
      const dirUp = pElbow.clone().sub(pShoulder).normalize();
      const fwdVec = new THREE.Vector3(0, 0, 1);

      const sleeveSpecs: Array<{
        p: THREE.Vector3;
        d: THREE.Vector3;
        rx: number;
        rz: number;
        w: SkinWeightPair[];
      }> = [
        {
          p: new THREE.Vector3(side * 0.11 * wFactor, 1.347 * hRatio, -0.001),
          d: new THREE.Vector3(side * 0.93, -0.37, 0).normalize(),
          rx: 0.041 * wFactor,
          rz: 0.049 * wFactor,
          w: [
            [BONE_IDX.Spine2, 0.72],
            [shIdx, 0.28],
          ],
        },
        {
          p: new THREE.Vector3(side * 0.135 * wFactor, 1.344 * hRatio, -0.002),
          d: new THREE.Vector3(side * 0.84, -0.54, 0).normalize(),
          rx: 0.046 * wFactor,
          rz: 0.053 * wFactor,
          w: [
            [BONE_IDX.Spine2, 0.35],
            [shIdx, 0.45],
            [armIdx, 0.2],
          ],
        },
        {
          p: new THREE.Vector3(side * 0.159 * wFactor, 1.338 * hRatio, -0.003),
          d: new THREE.Vector3(side * 0.71, -0.7, 0).normalize(),
          rx: 0.048 * wFactor,
          rz: 0.05 * wFactor,
          w: [
            [BONE_IDX.Spine2, 0.12],
            [shIdx, 0.33],
            [armIdx, 0.55],
          ],
        },
        {
          p: pShoulder.clone().lerp(pElbow, 0.09),
          d: new THREE.Vector3(side * 0.58, -0.81, 0).normalize(),
          rx: 0.048 * wFactor,
          rz: 0.047 * wFactor,
          w: [
            [shIdx, 0.15],
            [armIdx, 0.85],
          ],
        },
        {
          p: pShoulder.clone().lerp(pElbow, 0.22),
          d: dirUp,
          rx: 0.047 * wFactor,
          rz: 0.0455 * wFactor,
          w: [[armIdx, 1.0]],
        },
        {
          p: pShoulder.clone().lerp(pElbow, 0.38),
          d: dirUp,
          rx: 0.046 * wFactor,
          rz: 0.044 * wFactor,
          w: [[armIdx, 1.0]],
        },
        {
          p: pShoulder.clone().lerp(pElbow, 0.52),
          d: dirUp,
          rx: 0.0455 * wFactor,
          rz: 0.0435 * wFactor,
          w: [[armIdx, 1.0]],
        },
        {
          p: pShoulder.clone().lerp(pElbow, 0.538),
          d: dirUp,
          rx: 0.045 * wFactor,
          rz: 0.043 * wFactor,
          w: [[armIdx, 1.0]],
        },
        {
          p: pShoulder.clone().lerp(pElbow, 0.544),
          d: dirUp,
          rx: 0.043 * wFactor,
          rz: 0.0412 * wFactor,
          w: [[armIdx, 1.0]],
        },
        {
          p: pShoulder.clone().lerp(pElbow, 0.536),
          d: dirUp,
          rx: 0.0365 * wFactor,
          rz: 0.035 * wFactor,
          w: [[armIdx, 1.0]],
        },
      ];

      const radialSegs = 24;
      const slRings = sleeveSpecs.map((sp) => {
        const rAxis = new THREE.Vector3().crossVectors(fwdVec, sp.d).normalize();
        return { center: sp.p, right: rAxis, fwd: fwdVec, rx: sp.rx, rz: sp.rz };
      });
      const slGeo = createOrganicLoft(slRings, radialSegs, { capBottom: true });
      remapUVsToRect(slGeo, 0.02, 0.16, 0.5, 0.76);
      const vertsPerRing = radialSegs + 1;
      const totalRingVerts = sleeveSpecs.length * vertsPerRing;
      attachSkinWeights(slGeo, (_x, _y, _z, vertIdx) => {
        const rIdx = vertIdx < totalRingVerts ? Math.floor(vertIdx / vertsPerRing) : 0;
        return sleeveSpecs[clamp(rIdx, 0, sleeveSpecs.length - 1)].w;
      });
      parts.push(slGeo);
    });
  }

  return mergeSkinnedGeometries(parts);
}
