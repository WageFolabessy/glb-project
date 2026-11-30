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

export interface JacketGeometryResult {
  jacketGeo: THREE.BufferGeometry | null;
  hardwareParts: THREE.BufferGeometry[];
}

export interface PantsGeometryResult {
  jeansGeo: THREE.BufferGeometry | null;
  patchGeo: THREE.BufferGeometry;
  cuffGeo: THREE.BufferGeometry | null;
  selvedgeRedGeo: THREE.BufferGeometry | null;
}

interface JacketProfileRing {
  y: number;
  rx: number;
  rz: number;
  zOff: number;
  rearEase: number;
  quadEase: number;
}

export function buildMergedJacketGeometry(
  rig: HumanoidSkeletonResult,
  hRatio: number,
  wFactor: number,
  jacketOpen: boolean
): JacketGeometryResult {
  const parts: THREE.BufferGeometry[] = [];
  const hardwareParts: THREE.BufferGeometry[] = [];
  const bones = rig.boneDefs;

  const jOuterProfile: JacketProfileRing[] = [
    { y: 0.936, rx: 0.151, rz: 0.099, zOff: -0.0005, rearEase: 0.004, quadEase: 0.0045 },
    { y: 0.985, rx: 0.151, rz: 0.1, zOff: 0.0004, rearEase: 0.0025, quadEase: 0.0025 },
    { y: 1.07, rx: 0.153, rz: 0.101, zOff: 0.0012, rearEase: 0.0005, quadEase: 0.0005 },
    { y: 1.17, rx: 0.163, rz: 0.107, zOff: 0.002, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.275, rx: 0.173, rz: 0.11, zOff: 0.002, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.322, rx: 0.171, rz: 0.106, zOff: 0.002, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.356, rx: 0.158, rz: 0.099, zOff: 0.002, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.386, rx: 0.136, rz: 0.088, zOff: 0.002, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.408, rx: 0.082, rz: 0.068, zOff: 0.002, rearEase: 0.0, quadEase: 0.0 },
  ];
  const jProfile: JacketProfileRing[] = [
    { y: 0.939, rx: 0.144, rz: 0.092, zOff: -0.0005, rearEase: 0.004, quadEase: 0.0045 },
    ...jOuterProfile,
  ];

  function evalJacketRadialAdd(
    p: Pick<JacketProfileRing, 'rearEase' | 'quadEase'>,
    sinT: number,
    cosT: number
  ): number {
    let add = 0;
    if (p.rearEase > 0 && cosT > 0) add += p.rearEase * cosT * cosT * wFactor;
    if (p.quadEase > 0) {
      const sin2T = 2 * sinT * cosT;
      add += p.quadEase * sin2T * sin2T * wFactor;
    }
    return add;
  }

  function sampleProfileAtY(profile: JacketProfileRing[], yNorm: number): JacketProfileRing {
    if (yNorm <= profile[0].y) return profile[0];
    for (let i = 1; i < profile.length; i++) {
      if (yNorm <= profile[i].y) {
        const a = profile[i - 1];
        const b = profile[i];
        const t = (yNorm - a.y) / Math.max(1e-5, b.y - a.y);
        return {
          y: yNorm,
          rx: a.rx + (b.rx - a.rx) * t,
          rz: a.rz + (b.rz - a.rz) * t,
          zOff: a.zOff + (b.zOff - a.zOff) * t,
          rearEase: a.rearEase + (b.rearEase - a.rearEase) * t,
          quadEase: a.quadEase + (b.quadEase - a.quadEase) * t,
        };
      }
    }
    return profile[profile.length - 1];
  }

  function surfacePoint(yNorm: number, theta: number, outOffset = 0) {
    const p = sampleProfileAtY(jOuterProfile, yNorm);
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const radAdd = evalJacketRadialAdd(p, sinT, cosT);
    const a = p.rx * wFactor + radAdd;
    const b = p.rz * wFactor + radAdd;
    const sx = -sinT * a;
    const sz = p.zOff * wFactor - cosT * b;
    const nLen = Math.hypot(sinT / a, cosT / b) || 1;
    const nx = (-sinT / a) / nLen;
    const nz = (-cosT / b) / nLen;
    return {
      pos: new THREE.Vector3(sx + nx * outOffset, yNorm * hRatio, sz + nz * outOffset),
      rotY: Math.atan2(nx, nz),
      nx,
      nz,
    };
  }

  const jRings = jProfile.map((p) => ({
    center: new THREE.Vector3(0, p.y * hRatio, p.zOff * wFactor),
    rx: p.rx * wFactor,
    rz: p.rz * wFactor,
    shapeFn: (theta: number, v: number, sinT: number, cosT: number) => {
      const foldAmp = p.y > 0.99 && p.y < 1.355 ? 0.0016 : 0;
      const fold = foldAmp > 0 ? Math.sin(theta * 6 + v * 4) * foldAmp : 0;
      return { rxMul: 1, rzMul: 1, radialAdd: evalJacketRadialAdd(p, sinT, cosT) + fold };
    },
  }));

  const arcOpts = jacketOpen
    ? { arcStart: Math.PI * 1.18, arcLength: Math.PI * 1.64 }
    : { arcStart: 0, arcLength: Math.PI * 2 };

  const bodyShell = createOrganicLoft(jRings, 44, arcOpts);
  attachSkinWeights(bodyShell, (x, y, z) => computeTorsoWeights(x, y, z, hRatio, wFactor));
  parts.push(bodyShell);

  const collarProfile = [
    { y: 1.404, rx: 0.082, rz: 0.068 },
    { y: 1.428, rx: 0.068, rz: 0.058 },
    { y: 1.429, rx: 0.075, rz: 0.063 },
    { y: 1.404, rx: 0.086, rz: 0.073 },
    { y: 1.392, rx: 0.088, rz: 0.075 },
  ];
  const collarRings = collarProfile.map((p) => ({
    center: new THREE.Vector3(0, p.y * hRatio, 0.002),
    rx: p.rx * wFactor,
    rz: p.rz * wFactor,
  }));
  const jacketCollarGeo = createOrganicLoft(collarRings, 44, arcOpts);
  remapUVsToRect(jacketCollarGeo, 0.02, 0.17, 0.26, 0.72);
  attachSkinWeights(jacketCollarGeo, () => [
    [BONE_IDX.Spine2, 0.72],
    [BONE_IDX.Neck, 0.28],
  ]);
  parts.push(jacketCollarGeo);

  function buildCurvedJacketPatch(
    yMin: number,
    yMax: number,
    thetaCenter: number,
    halfTheta: number,
    maxOut: number,
    edgeOut: number,
    segU = 6,
    segV = 4
  ): THREE.BufferGeometry {
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    const stride = segU + 1;
    for (let iv = 0; iv <= segV; iv++) {
      const tv = iv / segV;
      const yNorm = yMin + (yMax - yMin) * tv;
      const edgeV = Math.min(tv, 1 - tv);
      for (let iu = 0; iu <= segU; iu++) {
        const tu = iu / segU;
        const theta = thetaCenter + (tu * 2 - 1) * halfTheta;
        const edgeU = Math.min(tu, 1 - tu);
        const insetMask = smoothstep(0.0, 0.18, Math.min(edgeU, edgeV));
        const off = edgeOut + (maxOut - edgeOut) * insetMask;
        const sp = surfacePoint(yNorm, theta, off);
        pos.push(sp.pos.x, sp.pos.y, sp.pos.z);
        uvs.push(0.02 + tu * 0.15, 0.28 + tv * 0.34);
      }
    }
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * stride + iu;
        const b = a + 1;
        const c = (iv + 1) * stride + iu;
        const d = c + 1;
        idx.push(a, b, d, a, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  [-1, 1].forEach((side) => {
    const pocketTheta = Math.PI + side * (jacketOpen ? 0.8 : 0.44);
    const pocket = buildCurvedJacketPatch(1.226, 1.288, pocketTheta, 0.175, 0.0068, 0.0018, 6, 4);
    attachSkinWeights(pocket, (x, y, z) => computeTorsoWeights(x, y, z, hRatio, wFactor));
    parts.push(pocket);

    const flap = buildCurvedJacketPatch(1.274, 1.296, pocketTheta, 0.188, 0.0092, 0.0032, 6, 3);
    attachSkinWeights(flap, (x, y, z) => computeTorsoWeights(x, y, z, hRatio, wFactor));
    parts.push(flap);

    const pBtnSurf = surfacePoint(1.284, pocketTheta, 0.0104);
    const pBtn = new THREE.CylinderGeometry(0.005, 0.005, 0.0035, 10);
    pBtn.rotateX(Math.PI / 2);
    pBtn.rotateY(pBtnSurf.rotY);
    pBtn.translate(pBtnSurf.pos.x, pBtnSurf.pos.y, pBtnSurf.pos.z);
    attachSkinWeights(pBtn, (x, y, z) => computeTorsoWeights(x, y, z, hRatio, wFactor));
    hardwareParts.push(pBtn);

    const tabTheta = side * 0.96;
    const tab = buildCurvedJacketPatch(0.956, 0.976, tabTheta, 0.175, 0.0055, 0.0014, 6, 2);
    attachSkinWeights(tab, (x, y, z) => computeTorsoWeights(x, y, z, hRatio, wFactor));
    parts.push(tab);

    [-0.08, 0.08].forEach((dTheta) => {
      const bSurf = surfacePoint(0.966, tabTheta + dTheta, 0.0066);
      const bBtn = new THREE.CylinderGeometry(0.0046, 0.0046, 0.0032, 8);
      bBtn.rotateX(Math.PI / 2);
      bBtn.rotateY(bSurf.rotY);
      bBtn.translate(bSurf.pos.x, bSurf.pos.y, bSurf.pos.z);
      attachSkinWeights(bBtn, (x, y, z) => computeTorsoWeights(x, y, z, hRatio, wFactor));
      hardwareParts.push(bBtn);
    });
  });

  for (let b = 0; b < 5; b++) {
    const byNorm = 1.352 - b * 0.088;
    const btnTheta = jacketOpen ? Math.PI * 0.785 : Math.PI;
    const btnSurf = surfacePoint(byNorm, btnTheta, 0.0014);
    const btn = new THREE.CylinderGeometry(0.006, 0.006, 0.0036, 10);
    btn.rotateX(Math.PI / 2);
    btn.rotateY(btnSurf.rotY);
    btn.translate(btnSurf.pos.x, btnSurf.pos.y, btnSurf.pos.z);
    attachSkinWeights(btn, (x, y, z) => computeTorsoWeights(x, y, z, hRatio, wFactor));
    hardwareParts.push(btn);
  }

  [1, -1].forEach((side) => {
    const isLeft = side === 1;
    const armBones = isLeft
      ? {
          sh: BONE_IDX.LeftShoulder,
          arm: BONE_IDX.LeftArm,
          fore: BONE_IDX.LeftForeArm,
          hand: BONE_IDX.LeftHand,
        }
      : {
          sh: BONE_IDX.RightShoulder,
          arm: BONE_IDX.RightArm,
          fore: BONE_IDX.RightForeArm,
          hand: BONE_IDX.RightHand,
        };

    const pSh = bones[armBones.arm].pos;
    const pEl = bones[armBones.fore].pos;
    const pWr = bones[armBones.hand].pos;

    const dirUp = pEl.clone().sub(pSh).normalize();
    const dirLow = pWr.clone().sub(pEl).normalize();
    const fwdVec = new THREE.Vector3(0, 0, 1);

    const sleevePts: Array<{
      p: THREE.Vector3;
      rx: number;
      rz: number;
      d: THREE.Vector3;
      crease: number;
      w: SkinWeightPair[] | null;
    }> = [
      {
        p: new THREE.Vector3(side * 0.116 * wFactor, 1.35 * hRatio, -0.001),
        rx: 0.045 * wFactor,
        rz: 0.054 * wFactor,
        d: new THREE.Vector3(side * 0.93, -0.37, 0).normalize(),
        crease: 0,
        w: [
          [BONE_IDX.Spine2, 0.72],
          [armBones.sh, 0.28],
        ],
      },
      {
        p: new THREE.Vector3(side * 0.141 * wFactor, 1.347 * hRatio, -0.002),
        rx: 0.05 * wFactor,
        rz: 0.058 * wFactor,
        d: new THREE.Vector3(side * 0.84, -0.54, 0).normalize(),
        crease: 0,
        w: [
          [BONE_IDX.Spine2, 0.35],
          [armBones.sh, 0.45],
          [armBones.arm, 0.2],
        ],
      },
      {
        p: new THREE.Vector3(side * 0.164 * wFactor, 1.341 * hRatio, -0.003),
        rx: 0.052 * wFactor,
        rz: 0.055 * wFactor,
        d: new THREE.Vector3(side * 0.71, -0.7, 0).normalize(),
        crease: 0,
        w: [
          [BONE_IDX.Spine2, 0.12],
          [armBones.sh, 0.33],
          [armBones.arm, 0.55],
        ],
      },
      {
        p: pSh.clone().lerp(pEl, 0.09),
        rx: 0.052 * wFactor,
        rz: 0.051 * wFactor,
        d: new THREE.Vector3(side * 0.58, -0.81, 0).normalize(),
        crease: 0,
        w: [
          [armBones.sh, 0.15],
          [armBones.arm, 0.85],
        ],
      },
      {
        p: pSh.clone().lerp(pEl, 0.24),
        rx: 0.052 * wFactor,
        rz: 0.049 * wFactor,
        d: dirUp,
        crease: 0.001,
        w: null,
      },
      {
        p: pSh.clone().lerp(pEl, 0.5),
        rx: 0.05 * wFactor,
        rz: 0.047 * wFactor,
        d: dirUp,
        crease: 0.002,
        w: null,
      },
      {
        p: pSh.clone().lerp(pEl, 0.74),
        rx: 0.049 * wFactor,
        rz: 0.046 * wFactor,
        d: dirUp,
        crease: 0.003,
        w: null,
      },
      {
        p: pEl,
        rx: 0.048 * wFactor,
        rz: 0.045 * wFactor,
        d: dirUp.clone().add(dirLow).normalize(),
        crease: 0.0035,
        w: null,
      },
      {
        p: pEl.clone().lerp(pWr, 0.35),
        rx: 0.045 * wFactor,
        rz: 0.042 * wFactor,
        d: dirLow,
        crease: 0.003,
        w: null,
      },
      {
        p: pEl.clone().lerp(pWr, 0.75),
        rx: 0.04 * wFactor,
        rz: 0.038 * wFactor,
        d: dirLow,
        crease: 0.002,
        w: null,
      },
      {
        p: pEl.clone().lerp(pWr, 0.87),
        rx: 0.041 * wFactor,
        rz: 0.039 * wFactor,
        d: dirLow,
        crease: 0,
        w: null,
      },
      {
        p: pEl.clone().lerp(pWr, 0.97),
        rx: 0.039 * wFactor,
        rz: 0.037 * wFactor,
        d: dirLow,
        crease: 0,
        w: null,
      },
      {
        p: pEl.clone().lerp(pWr, 0.96),
        rx: 0.024 * wFactor,
        rz: 0.028 * wFactor,
        d: dirLow,
        crease: 0,
        w: null,
      },
    ];

    const radialSegs = 24;
    const slRings = sleevePts.map((sp, idx) => {
      const rAxis = new THREE.Vector3().crossVectors(fwdVec, sp.d).normalize();
      return {
        center: sp.p,
        right: rAxis,
        fwd: fwdVec,
        rx: sp.rx,
        rz: sp.rz,
        shapeFn: (theta: number) => ({
          rxMul: 1,
          rzMul: 1,
          radialAdd: Math.sin(theta * 3 + idx * 1.4) * sp.crease,
        }),
      };
    });

    const slGeo = createOrganicLoft(slRings, radialSegs, { capBottom: true });
    const lowerLen = pEl.distanceTo(pWr);
    const vertsPerRing = radialSegs + 1;
    const totalRingVerts = sleevePts.length * vertsPerRing;
    attachSkinWeights(slGeo, (x, y, z, vertIdx) => {
      const rIdx = vertIdx < totalRingVerts ? Math.floor(vertIdx / vertsPerRing) : 0;
      const explicitW = sleevePts[clamp(rIdx, 0, sleevePts.length - 1)].w;
      if (explicitW) return explicitW;

      const v = new THREE.Vector3(x, y, z);
      const dFromEl = v.clone().sub(pEl).dot(dirLow);
      const tFore = smoothstep(-0.048, 0.048, dFromEl);
      const tHand = smoothstep(lowerLen - 0.025, lowerLen + 0.01, dFromEl);
      return [
        [armBones.arm, 1 - tFore],
        [armBones.fore, tFore * (1 - tHand)],
        [armBones.hand, tFore * tHand],
      ];
    });
    parts.push(slGeo);

    const cuffPos = pEl.clone().lerp(pWr, 0.92);
    const cAxis = new THREE.Vector3().crossVectors(fwdVec, dirLow).normalize();
    if (cAxis.x * side < 0) cAxis.negate();
    const cOutNormal = cAxis.clone().addScaledVector(fwdVec, -0.18).normalize();
    const cBtn = new THREE.CylinderGeometry(0.0046, 0.0046, 0.0036, 8);
    const cQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), cOutNormal);
    cBtn.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(cQuat));
    cBtn.translate(
      cuffPos.x + cOutNormal.x * (0.039 * wFactor),
      cuffPos.y + cOutNormal.y * (0.039 * wFactor),
      cuffPos.z + cOutNormal.z * (0.039 * wFactor)
    );
    attachSkinWeights(cBtn, () => [
      [armBones.fore, 0.85],
      [armBones.hand, 0.15],
    ]);
    hardwareParts.push(cBtn);
  });

  return {
    jacketGeo: mergeSkinnedGeometries(parts),
    hardwareParts,
  };
}

interface PelvLevel {
  y: number;
  rx: number;
  rz: number;
  zOff: number;
  frontFlat: number;
  glute: number;
  quadFill: number;
  cleft: number;
  split: number;
}

export function buildMergedPantsGeometry(
  rig: HumanoidSkeletonResult,
  hRatio: number,
  wFactor: number
): PantsGeometryResult {
  const denimParts: THREE.BufferGeometry[] = [];
  const accentParts: Array<{ geo: THREE.BufferGeometry; type: 'cuff' | 'red' }> = [];
  const bones = rig.boneDefs;

  const waistTopY = 0.964;
  const crotchY = 0.824;
  const pAnkleL = bones[BONE_IDX.LeftFoot].pos;
  const cuffTopYNorm = (pAnkleL.y + 0.062 * hRatio) / hRatio;

  function yNormToPantsV(yNorm: number): number {
    const t = clamp((yNorm - cuffTopYNorm) / Math.max(1e-5, waistTopY - cuffTopYNorm), 0, 1);
    return 0.02 + t * 0.78;
  }

  const pelvLevels: PelvLevel[] = [
    { y: 0.96, rx: 0.118, rz: 0.071, zOff: 0.0, frontFlat: 0.0, glute: 0.0, quadFill: 0.0, cleft: 0.0, split: 0.0 },
    { y: 0.964, rx: 0.127, rz: 0.077, zOff: 0.0, frontFlat: 0.0, glute: 0.0, quadFill: 0.002, cleft: 0.0, split: 0.0 },
    { y: 0.94, rx: 0.131, rz: 0.079, zOff: -0.0005, frontFlat: 0.001, glute: 0.002, quadFill: 0.004, cleft: 0.15, split: 0.0 },
    { y: 0.914, rx: 0.137, rz: 0.081, zOff: -0.0012, frontFlat: 0.002, glute: 0.004, quadFill: 0.007, cleft: 0.45, split: 0.0 },
    { y: 0.888, rx: 0.141, rz: 0.081, zOff: -0.0018, frontFlat: 0.003, glute: 0.005, quadFill: 0.009, cleft: 0.8, split: 0.08 },
    { y: 0.862, rx: 0.142, rz: 0.079, zOff: -0.002, frontFlat: 0.003, glute: 0.004, quadFill: 0.008, cleft: 0.7, split: 0.28 },
    { y: 0.84, rx: 0.142, rz: 0.076, zOff: -0.0016, frontFlat: 0.002, glute: 0.002, quadFill: 0.005, cleft: 0.35, split: 0.64 },
    { y: crotchY, rx: 0.142, rz: 0.073, zOff: -0.001, frontFlat: 0.0, glute: 0.0, quadFill: 0.0, cleft: 0.0, split: 1.0 },
  ];

  const splitCxMag = 0.073 * wFactor;
  const splitRxT = 0.069 * wFactor;
  const splitRzT = 0.071 * wFactor;
  const splitCzT = -0.001 * wFactor;

  function evalThighSplitXZ(theta: number) {
    const uRaw = (((theta / (Math.PI * 2)) % 1) + 1) % 1;
    const isRight = uRaw <= 0.5;
    const f = isRight ? uRaw / 0.5 : (uRaw - 0.5) / 0.5;
    const alpha = isRight
      ? -0.28 * Math.PI + f * 1.56 * Math.PI
      : 0.72 * Math.PI + f * 1.56 * Math.PI;
    const cx = isRight ? -splitCxMag : splitCxMag;
    const tx = cx - Math.sin(alpha) * splitRxT;
    const tz = splitCzT - Math.cos(alpha) * splitRzT;
    const crotchPull = 1 - smoothstep(0.0, 0.16, Math.min(f, 1 - f));
    const crotchEase = (Math.cos(alpha) < 0 ? 0.01 : -0.01) * crotchPull * wFactor;
    return { x: tx * (1 - crotchPull), z: tz + crotchEase };
  }

  function evalPelvXZ(level: PelvLevel, theta: number) {
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const rearF = cosT > 0 ? cosT * cosT : 0;
    const frontF = cosT < 0 ? cosT * cosT : 0;
    const sin2T = 2 * sinT * cosT;
    const cleftDip = -0.0026 * Math.exp(-(sinT * sinT) / 0.05) * rearF * level.cleft;
    const radAdd =
      (level.glute * rearF - level.frontFlat * frontF + level.quadFill * sin2T * sin2T + cleftDip) *
      wFactor;
    const wx = -sinT * (level.rx * wFactor + radAdd);
    const wz = level.zOff * wFactor - cosT * (level.rz * wFactor + radAdd);
    if (level.split <= 0) return { x: wx, z: wz };
    const sp = evalThighSplitXZ(theta);
    const s = level.split;
    return { x: wx + (sp.x - wx) * s, z: wz + (sp.z - wz) * s };
  }

  function samplePelvLevel(yNorm: number): PelvLevel {
    const outerStart = 1;
    const outerEnd = pelvLevels.length - 1;
    if (yNorm >= pelvLevels[outerStart].y) return pelvLevels[outerStart];
    if (yNorm <= pelvLevels[outerEnd].y) return pelvLevels[outerEnd];
    for (let i = outerStart; i < outerEnd; i++) {
      const a = pelvLevels[i];
      const b = pelvLevels[i + 1];
      if (yNorm <= a.y && yNorm >= b.y) {
        const t = (a.y - yNorm) / Math.max(1e-5, a.y - b.y);
        return {
          y: yNorm,
          rx: a.rx + (b.rx - a.rx) * t,
          rz: a.rz + (b.rz - a.rz) * t,
          zOff: a.zOff + (b.zOff - a.zOff) * t,
          frontFlat: a.frontFlat + (b.frontFlat - a.frontFlat) * t,
          glute: a.glute + (b.glute - a.glute) * t,
          quadFill: a.quadFill + (b.quadFill - a.quadFill) * t,
          cleft: a.cleft + (b.cleft - a.cleft) * t,
          split: a.split + (b.split - a.split) * t,
        };
      }
    }
    return pelvLevels[outerEnd];
  }

  function pelvSurfacePoint(yNorm: number, theta: number, outOffset = 0): THREE.Vector3 {
    const lv = samplePelvLevel(yNorm);
    const c = evalPelvXZ(lv, theta);
    const base = new THREE.Vector3(c.x, yNorm * hRatio, c.z);
    if (outOffset === 0) return base;
    const dT = 0.008;
    const dY = 0.003;
    const pT1 = evalPelvXZ(lv, theta + dT);
    const pT0 = evalPelvXZ(lv, theta - dT);
    const tTheta = new THREE.Vector3(pT1.x - pT0.x, 0, pT1.z - pT0.z);
    const yUp = clamp(yNorm + dY, crotchY, waistTopY);
    const yDn = clamp(yNorm - dY, crotchY, waistTopY);
    const pY1 = evalPelvXZ(samplePelvLevel(yUp), theta);
    const pY0 = evalPelvXZ(samplePelvLevel(yDn), theta);
    const tY = new THREE.Vector3(pY1.x - pY0.x, (yUp - yDn) * hRatio, pY1.z - pY0.z);
    const n = new THREE.Vector3().crossVectors(tTheta, tY).normalize();
    return base.addScaledVector(n, outOffset);
  }

  function computeJeansWeights(x: number, y: number, sideHint = 0): SkinWeightPair[] {
    if (y >= 0.92 * hRatio) {
      const tSpine = smoothstep(0.92 * hRatio, 1.035 * hRatio, y);
      return [
        [BONE_IDX.Hips, 1 - tSpine],
        [BONE_IDX.Spine, tSpine],
      ];
    }
    const isLeft = sideHint !== 0 ? sideHint > 0 : x >= 0;
    const upIdx = isLeft ? BONE_IDX.LeftUpLeg : BONE_IDX.RightUpLeg;
    const legIdx = isLeft ? BONE_IDX.LeftLeg : BONE_IDX.RightLeg;
    const footIdx = isLeft ? BONE_IDX.LeftFoot : BONE_IDX.RightFoot;
    const pKnee = bones[legIdx].pos;
    const pAnkle = bones[footIdx].pos;

    const tSide = smoothstep(0.004 * wFactor, 0.055 * wFactor, Math.abs(x));
    const tUpperHip = smoothstep(crotchY * hRatio, 0.905 * hRatio, y);
    const tLowerHip = smoothstep(0.755 * hRatio, 0.832 * hRatio, y);
    const wHips = clamp(
      tUpperHip + (1 - tUpperHip) * tLowerHip * (0.42 + 0.58 * (1 - tSide)),
      0,
      1
    );

    const tKnee = smoothstep(pKnee.y + 0.065, pKnee.y - 0.065, y);
    const tAnkle = smoothstep(pAnkle.y + 0.06, pAnkle.y - 0.02, y);
    const rem = 1 - wHips;
    return [
      [BONE_IDX.Hips, wHips],
      [upIdx, rem * (1 - tKnee)],
      [legIdx, rem * tKnee * (1 - tAnkle)],
      [footIdx, rem * tKnee * tAnkle],
    ];
  }

  const FULL_SEGS = 48;
  const HALF_SEGS = 24;
  const tPositions: number[] = [];
  const tUvs: number[] = [];
  const tIndices: number[] = [];
  const tSideHints: number[] = [];

  function pushVert(x: number, y: number, z: number, u: number, v: number, sideHint: number): number {
    const idx = tPositions.length / 3;
    tPositions.push(x, y, z);
    tUvs.push(u, v);
    tSideHints.push(sideHint);
    return idx;
  }

  const pelvRowStarts: number[] = [];
  for (let r = 0; r < pelvLevels.length; r++) {
    const lv = pelvLevels[r];
    const vCoord = yNormToPantsV(lv.y);
    pelvRowStarts.push(tPositions.length / 3);
    for (let s = 0; s <= FULL_SEGS; s++) {
      const theta = (s / FULL_SEGS) * Math.PI * 2;
      const pt = evalPelvXZ(lv, theta);
      pushVert(pt.x, lv.y * hRatio, pt.z, s / FULL_SEGS, vCoord, 0);
    }
  }
  for (let r = 0; r < pelvLevels.length - 1; r++) {
    const r0 = pelvRowStarts[r];
    const r1 = pelvRowStarts[r + 1];
    for (let s = 0; s < FULL_SEGS; s++) {
      const a = r0 + s;
      const b = a + 1;
      const c = r1 + s;
      const d = c + 1;
      tIndices.push(a, c, d, a, d, b);
    }
  }

  const bifRowStart = pelvRowStarts[pelvLevels.length - 1];
  const bifV = yNormToPantsV(crotchY);
  const ptB1 = new THREE.Vector3(0, (crotchY - 0.004) * hRatio, 0.024 * wFactor);
  const ptB2 = new THREE.Vector3(0, (crotchY - 0.006) * hRatio, -0.001 * wFactor);
  const ptB3 = new THREE.Vector3(0, (crotchY - 0.004) * hRatio, -0.025 * wFactor);

  [-1, 1].forEach((side) => {
    const isLeft = side === 1;
    const upIdx = isLeft ? BONE_IDX.LeftUpLeg : BONE_IDX.RightUpLeg;
    const legIdx = isLeft ? BONE_IDX.LeftLeg : BONE_IDX.RightLeg;
    const footIdx = isLeft ? BONE_IDX.LeftFoot : BONE_IDX.RightFoot;

    const pHip = bones[upIdx].pos;
    const pKnee = bones[legIdx].pos;
    const pAnkle = bones[footIdx].pos;
    const cuffTopY = pAnkle.y + 0.062 * hRatio;
    const cuffBotY = pAnkle.y + 0.018 * hRatio;

    const legDefs = [
      { y: 0.798 * hRatio, x: side * 0.075 * wFactor, z: 0.0, rx: 0.068, rz: 0.07, crease: 0.0007 },
      { y: 0.756 * hRatio, x: side * 0.079 * wFactor, z: 0.001, rx: 0.067, rz: 0.069, crease: 0.0014 },
      { y: pHip.y * 0.55 + pKnee.y * 0.45, x: pHip.x * 0.55 + pKnee.x * 0.45, z: 0.003, rx: 0.062, rz: 0.064, crease: 0.002 },
      { y: pKnee.y + 0.055 * hRatio, x: pKnee.x, z: 0.006, rx: 0.056, rz: 0.058, crease: 0.0026 },
      { y: pKnee.y, x: pKnee.x, z: 0.008, rx: 0.054, rz: 0.057, crease: 0.0032 },
      { y: pKnee.y - 0.055 * hRatio, x: pKnee.x, z: 0.004, rx: 0.053, rz: 0.055, crease: 0.0026 },
      { y: pKnee.y * 0.5 + pAnkle.y * 0.5, x: pAnkle.x, z: -0.001, rx: 0.051, rz: 0.054, crease: 0.002 },
      { y: cuffTopY + 0.035 * hRatio, x: pAnkle.x, z: -0.004, rx: 0.048, rz: 0.05, crease: 0.0018 },
      { y: cuffTopY, x: pAnkle.x, z: -0.005, rx: 0.047, rz: 0.049, crease: 0.0 },
    ];

    const legRingSlots: number[][] = [];
    const topSlots: number[] = [];
    if (!isLeft) {
      for (let k = 0; k <= HALF_SEGS; k++) topSlots.push(bifRowStart + k);
      topSlots.push(pushVert(ptB1.x, ptB1.y, ptB1.z, 25 / FULL_SEGS, bifV, side));
      topSlots.push(pushVert(ptB2.x, ptB2.y, ptB2.z, 26 / FULL_SEGS, bifV, side));
      topSlots.push(pushVert(ptB2.x, ptB2.y, ptB2.z, 46 / FULL_SEGS, bifV, side));
      topSlots.push(pushVert(ptB3.x, ptB3.y, ptB3.z, 47 / FULL_SEGS, bifV, side));
      const s0x = tPositions[bifRowStart * 3];
      const s0y = tPositions[bifRowStart * 3 + 1];
      const s0z = tPositions[bifRowStart * 3 + 2];
      topSlots.push(pushVert(s0x, s0y, s0z, 48 / FULL_SEGS, bifV, side));
    } else {
      for (let k = 0; k <= HALF_SEGS; k++) topSlots.push(bifRowStart + HALF_SEGS + k);
      const s48Idx = bifRowStart + FULL_SEGS;
      topSlots.push(
        pushVert(
          tPositions[s48Idx * 3],
          tPositions[s48Idx * 3 + 1],
          tPositions[s48Idx * 3 + 2],
          0 / FULL_SEGS,
          bifV,
          side
        )
      );
      topSlots.push(pushVert(ptB3.x, ptB3.y, ptB3.z, 1 / FULL_SEGS, bifV, side));
      topSlots.push(pushVert(ptB2.x, ptB2.y, ptB2.z, 2 / FULL_SEGS, bifV, side));
      topSlots.push(pushVert(ptB2.x, ptB2.y, ptB2.z, 22 / FULL_SEGS, bifV, side));
      topSlots.push(pushVert(ptB1.x, ptB1.y, ptB1.z, 23 / FULL_SEGS, bifV, side));
      const s24Idx = bifRowStart + HALF_SEGS;
      topSlots.push(
        pushVert(
          tPositions[s24Idx * 3],
          tPositions[s24Idx * 3 + 1],
          tPositions[s24Idx * 3 + 2],
          24 / FULL_SEGS,
          bifV,
          side
        )
      );
    }
    legRingSlots.push(topSlots);

    const slotDefs: Array<{ a: number; u: number }> = [];
    if (!isLeft) {
      for (let k = 0; k <= HALF_SEGS; k++) {
        slotDefs.push({ a: -0.28 * Math.PI + (k / HALF_SEGS) * 1.56 * Math.PI, u: k / FULL_SEGS });
      }
      slotDefs.push({ a: 1.39 * Math.PI, u: 25 / FULL_SEGS });
      slotDefs.push({ a: 1.5 * Math.PI, u: 26 / FULL_SEGS });
      slotDefs.push({ a: 1.5 * Math.PI, u: 46 / FULL_SEGS });
      slotDefs.push({ a: 1.61 * Math.PI, u: 47 / FULL_SEGS });
      slotDefs.push({ a: 1.72 * Math.PI, u: 48 / FULL_SEGS });
    } else {
      for (let k = 0; k <= HALF_SEGS; k++) {
        slotDefs.push({
          a: 0.72 * Math.PI + (k / HALF_SEGS) * 1.56 * Math.PI,
          u: (HALF_SEGS + k) / FULL_SEGS,
        });
      }
      slotDefs.push({ a: 0.28 * Math.PI, u: 0 / FULL_SEGS });
      slotDefs.push({ a: 0.39 * Math.PI, u: 1 / FULL_SEGS });
      slotDefs.push({ a: 0.5 * Math.PI, u: 2 / FULL_SEGS });
      slotDefs.push({ a: 0.5 * Math.PI, u: 22 / FULL_SEGS });
      slotDefs.push({ a: 0.61 * Math.PI, u: 23 / FULL_SEGS });
      slotDefs.push({ a: 0.72 * Math.PI, u: 24 / FULL_SEGS });
    }

    legDefs.forEach((ld, jIdx) => {
      const vCoord = yNormToPantsV(ld.y / hRatio);
      const rx = ld.rx * wFactor;
      const rz = ld.rz * wFactor;
      const row: number[] = [];
      for (let i = 0; i < slotDefs.length; i++) {
        const sd = slotDefs[i];
        const cAdd = Math.sin(sd.a * 3 + (jIdx + 1) * 1.7) * ld.crease;
        const px = ld.x - Math.sin(sd.a) * (rx + cAdd);
        const pz = ld.z - Math.cos(sd.a) * (rz + cAdd);
        row.push(pushVert(px, ld.y, pz, sd.u, vCoord, side));
      }
      legRingSlots.push(row);
    });

    const quadPairs: Array<[number, number]> = [];
    for (let k = 0; k < HALF_SEGS; k++) quadPairs.push([k, k + 1]);
    if (!isLeft) {
      quadPairs.push([24, 25], [25, 26], [27, 28], [28, 29]);
    } else {
      quadPairs.push([25, 26], [26, 27], [28, 29], [29, 30]);
    }

    for (let j = 0; j < legRingSlots.length - 1; j++) {
      const rowTop = legRingSlots[j];
      const rowBot = legRingSlots[j + 1];
      for (let p = 0; p < quadPairs.length; p++) {
        const [i0, i1] = quadPairs[p];
        const a = rowTop[i0];
        const b = rowTop[i1];
        const c = rowBot[i0];
        const d = rowBot[i1];
        tIndices.push(a, c, d, a, d, b);
      }
    }

    const lastLd = legDefs[legDefs.length - 1];
    const lastRow = legRingSlots[legRingSlots.length - 1];
    const capCenter = pushVert(lastLd.x, lastLd.y, lastLd.z, isLeft ? 0.75 : 0.25, 0.02, side);
    for (let p = 0; p < quadPairs.length; p++) {
      const [i0, i1] = quadPairs[p];
      tIndices.push(capCenter, lastRow[i1], lastRow[i0]);
    }

    const cuffRings = [
      { center: new THREE.Vector3(pAnkle.x, cuffBotY + 0.003, -0.005), rx: 0.043 * wFactor, rz: 0.045 * wFactor },
      { center: new THREE.Vector3(pAnkle.x, cuffBotY, -0.005), rx: 0.0535 * wFactor, rz: 0.0555 * wFactor },
      { center: new THREE.Vector3(pAnkle.x, (cuffBotY + cuffTopY) / 2, -0.005), rx: 0.055 * wFactor, rz: 0.057 * wFactor },
      { center: new THREE.Vector3(pAnkle.x, cuffTopY, -0.005), rx: 0.0532 * wFactor, rz: 0.0552 * wFactor },
      { center: new THREE.Vector3(pAnkle.x, cuffTopY - 0.001, -0.005), rx: 0.0435 * wFactor, rz: 0.0455 * wFactor },
    ];
    const cuffGeo = createOrganicLoft(cuffRings, 24);
    attachSkinWeights(cuffGeo, () => [
      [legIdx, 0.85],
      [footIdx, 0.15],
    ]);
    accentParts.push({ geo: cuffGeo, type: 'cuff' });

    const selLine = new THREE.BoxGeometry(0.0026, (cuffTopY - cuffBotY) * 0.88, 0.0042);
    selLine.translate(pAnkle.x + side * (0.0548 * wFactor), (cuffBotY + cuffTopY) / 2, -0.005);
    attachSkinWeights(selLine, () => [
      [legIdx, 0.85],
      [footIdx, 0.15],
    ]);
    accentParts.push({ geo: selLine, type: 'red' });
  });

  const trousersGeo = new THREE.BufferGeometry();
  trousersGeo.setAttribute('position', new THREE.Float32BufferAttribute(tPositions, 3));
  trousersGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tUvs, 2));
  trousersGeo.setIndex(tIndices);
  trousersGeo.computeVertexNormals();

  const nAttr = trousersGeo.attributes.normal;
  const pAttr = trousersGeo.attributes.position;
  const seamGroups = new Map<string, number[]>();
  for (let i = 0; i < pAttr.count; i++) {
    const key = `${Math.round(pAttr.getX(i) * 10000)},${Math.round(pAttr.getY(i) * 10000)},${Math.round(pAttr.getZ(i) * 10000)}`;
    let grp = seamGroups.get(key);
    if (!grp) {
      grp = [];
      seamGroups.set(key, grp);
    }
    grp.push(i);
  }
  for (const grp of seamGroups.values()) {
    if (grp.length < 2) continue;
    let nx = 0;
    let ny = 0;
    let nz = 0;
    for (let k = 0; k < grp.length; k++) {
      const idx = grp[k];
      nx += nAttr.getX(idx);
      ny += nAttr.getY(idx);
      nz += nAttr.getZ(idx);
    }
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    for (let k = 0; k < grp.length; k++) {
      nAttr.setXYZ(grp[k], nx, ny, nz);
    }
  }
  nAttr.needsUpdate = true;

  attachSkinWeights(trousersGeo, (x, y, _z, vertIdx) =>
    computeJeansWeights(x, y, tSideHints[vertIdx] || 0)
  );
  denimParts.push(trousersGeo);

  function buildCurvedBackPocket(side: number): THREE.BufferGeometry {
    const segU = 8;
    const segV = 8;
    const stride = segU + 1;
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    const thetaCenter = side * -0.44;
    const yTopBase = 0.91;
    const yBotTip = 0.844;
    const vPointLift = 0.013;

    for (let iv = 0; iv <= segV; iv++) {
      const tv = iv / segV;
      for (let iu = 0; iu <= segU; iu++) {
        const tu = iu / segU;
        const su = tu * 2 - 1;
        const widthTaper = 0.89 + 0.11 * tv;
        const halfTheta = 0.275 * widthTaper;
        const theta = thetaCenter + su * halfTheta;

        const yBottom = yBotTip + Math.abs(su) * vPointLift;
        const yTop = yTopBase + side * su * 0.0025;
        const yNorm = yBottom + (yTop - yBottom) * tv;

        const sideEdge = smoothstep(0.0, 0.16, 1 - Math.abs(su));
        const botEdge = smoothstep(0.0, 0.16, tv);
        const topLip = tv > 0.9 ? 1.0 + (tv - 0.9) * 1.4 : 1.0;
        const off = (0.0004 + 0.0024 * sideEdge * botEdge) * topLip;

        const pt = pelvSurfacePoint(yNorm, theta, off);
        pos.push(pt.x, pt.y, pt.z);
        uvs.push(0.03 + tu * 0.94, 0.838 + tv * (0.99 - 0.838));
      }
    }
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * stride + iu;
        const b = a + 1;
        const c = (iv + 1) * stride + iu;
        const d = c + 1;
        idx.push(a, b, d, a, d, c);
      }
    }

    const mouthBase = pos.length / 3;
    const topRowStart = segV * stride;
    for (let iu = 0; iu <= segU; iu++) {
      const tu = iu / segU;
      const su = tu * 2 - 1;
      const theta = thetaCenter + su * 0.275;
      const yTop = yTopBase + side * su * 0.0025 - 0.0025;
      const pt = pelvSurfacePoint(yTop, theta, 0.0002);
      pos.push(pt.x, pt.y, pt.z);
      uvs.push(0.03 + tu * 0.94, 0.988);
    }
    for (let iu = 0; iu < segU; iu++) {
      const a = topRowStart + iu;
      const b = a + 1;
      const c = mouthBase + iu;
      const d = c + 1;
      idx.push(a, b, d, a, d, c);
    }

    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  [-1, 1].forEach((side) => {
    const bp = buildCurvedBackPocket(side);
    attachSkinWeights(bp, (x, y) => computeJeansWeights(x, y, side));
    denimParts.push(bp);
  });

  function buildCurvedLeatherPatch(): THREE.BufferGeometry {
    const segU = 6;
    const segV = 4;
    const stride = segU + 1;
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    const thetaCenter = 0.46;
    const halfTheta = 0.185;
    const yMin = 0.937;
    const yMax = 0.961;
    for (let iv = 0; iv <= segV; iv++) {
      const tv = iv / segV;
      const yNorm = yMin + (yMax - yMin) * tv;
      const eV = Math.min(tv, 1 - tv);
      for (let iu = 0; iu <= segU; iu++) {
        const tu = iu / segU;
        const theta = thetaCenter + (tu * 2 - 1) * halfTheta;
        const eU = Math.min(tu, 1 - tu);
        const bevel = smoothstep(0.0, 0.18, Math.min(eU, eV));
        const pt = pelvSurfacePoint(yNorm, theta, 0.0003 + 0.0014 * bevel);
        pos.push(pt.x, pt.y, pt.z);
        uvs.push(tu, tv);
      }
    }
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = iv * stride + iu;
        const b = a + 1;
        const c = (iv + 1) * stride + iu;
        const d = c + 1;
        idx.push(a, b, d, a, d, c);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  const patchGeo = buildCurvedLeatherPatch();
  attachSkinWeights(patchGeo, (x, y) => computeJeansWeights(x, y, 0));

  return {
    jeansGeo: mergeSkinnedGeometries(denimParts),
    patchGeo,
    cuffGeo: mergeSkinnedGeometries(
      accentParts.filter((a) => a.type === 'cuff').map((a) => a.geo)
    ),
    selvedgeRedGeo: mergeSkinnedGeometries(
      accentParts.filter((a) => a.type === 'red').map((a) => a.geo)
    ),
  };
}
