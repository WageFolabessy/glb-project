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
  hardwareParts: THREE.BufferGeometry[];
}

export interface PantsCuffRingSpec {
  y: number;
  rx: number;
  rz: number;
}

export interface PantsCuffMetrics {
  cuffBotY: number;
  cuffTopY: number;
  legBottomInsideY: number;
  legRxAtCuffTop: number;
  cuffInnerTopRx: number;
  cuffOuterMaxRx: number;
  cuffRings: PantsCuffRingSpec[];
}

/**
 * Shared parametric rolled-cuff profile used by Pants_Denim, Pants_Cuff, and
 * Pants_SelvedgeRed so the folded denim cuff interlocks tightly over the trouser
 * leg with zero see-through gap from any level or grazing camera angle.
 */
export function getPantsCuffMetrics(
  ankleY: number,
  hRatio: number,
  wFactor: number
): PantsCuffMetrics {
  const cuffBotY = ankleY + 0.019 * hRatio;
  const cuffTopY = ankleY + 0.064 * hRatio;
  const legBottomInsideY = cuffBotY + 0.0014 * hRatio;
  const legRxAtCuffTop = 0.0484 * wFactor;
  const cuffInnerTopRx = 0.0456 * wFactor;
  const cuffOuterMaxRx = 0.0532 * wFactor;

  const cuffRings: PantsCuffRingSpec[] = [
    // 0: inner bottom liner (sits cleanly outside sock, inside bottom opening)
    { y: cuffBotY + 0.015 * hRatio, rx: 0.0432 * wFactor, rz: 0.0452 * wFactor },
    // 1: inner bottom fold shoulder
    { y: cuffBotY + 0.0024 * hRatio, rx: 0.0448 * wFactor, rz: 0.0468 * wFactor },
    // 2: bottom folded crease apex
    { y: cuffBotY, rx: 0.049 * wFactor, rz: 0.051 * wFactor },
    // 3: lower outer rolled corner
    { y: cuffBotY + 0.004 * hRatio, rx: 0.0524 * wFactor, rz: 0.0544 * wFactor },
    // 4: lower-mid outer selvedge cuff wall
    { y: cuffBotY + 0.017 * hRatio, rx: cuffOuterMaxRx, rz: 0.0552 * wFactor },
    // 5: upper-mid outer selvedge cuff wall
    { y: cuffTopY - 0.011 * hRatio, rx: 0.053 * wFactor, rz: 0.055 * wFactor },
    // 6: top outer hem lip (chain-stitch roping band)
    { y: cuffTopY - 0.0026 * hRatio, rx: 0.0522 * wFactor, rz: 0.0542 * wFactor },
    // 7: top rolled cuff crown
    { y: cuffTopY, rx: 0.0502 * wFactor, rz: 0.0522 * wFactor },
    // 8: top inner lip tucking inside outer pant leg wall (0.0470 < 0.0484)
    { y: cuffTopY - 0.0022 * hRatio, rx: 0.047 * wFactor, rz: 0.049 * wFactor },
    // 9: deep inner tuck buried 12mm down inside outer pant leg (watertight seal)
    { y: cuffTopY - 0.012 * hRatio, rx: cuffInnerTopRx, rz: 0.0476 * wFactor },
  ];

  return {
    cuffBotY,
    cuffTopY,
    legBottomInsideY,
    legRxAtCuffTop,
    cuffInnerTopRx,
    cuffOuterMaxRx,
    cuffRings,
  };
}

/**
 * Evaluates subtle organic 14oz raw selvedge cuff radial modulation:
 * crisp slight ridge at the pressed-open lateral outseam plus gentle fabric drape.
 */
export function evaluateCuffRadialMod(
  theta: number,
  side: number,
  wFactor: number
): number {
  const outseamTheta = side > 0 ? Math.PI * 1.5 : Math.PI * 0.5;
  let dTheta = theta - outseamTheta;
  while (dTheta > Math.PI) dTheta -= Math.PI * 2;
  while (dTheta < -Math.PI) dTheta += Math.PI * 2;
  // Subtle authentic raised allowance along the pressed-open lateral outseam
  const outseamRidge = 0.00075 * Math.exp(-(dTheta * dTheta) / 0.022);
  // Subtle natural 14oz denim oval drape (never looks like a rigid plastic tube)
  const organicWave = Math.sin(theta * 2 + side * 0.45) * 0.00045;
  return (outseamRidge + organicWave) * wFactor;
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
  const hardwareParts: THREE.BufferGeometry[] = [];
  const bones = rig.boneDefs;

  const waistTopY = 0.964;
  const crotchY = 0.824;
  const pAnkleL = bones[BONE_IDX.LeftFoot].pos;
  const refCuff = getPantsCuffMetrics(pAnkleL.y, hRatio, wFactor);
  const cuffTopYNorm = refCuff.cuffTopY / hRatio;

  function yNormToPantsV(yNorm: number): number {
    const t = clamp((yNorm - cuffTopYNorm) / Math.max(1e-5, waistTopY - cuffTopYNorm), 0, 1);
    return 0.02 + t * 0.78;
  }

  // Subtle 3D waistband ridge (y: 0.941..0.964) + smooth anatomical pelvis-to-crotch transition
  const pelvLevels: PelvLevel[] = [
    { y: 0.959, rx: 0.118, rz: 0.071, zOff: 0.0, frontFlat: 0.0, glute: 0.0, quadFill: 0.0, cleft: 0.0, split: 0.0 },
    { y: 0.964, rx: 0.1282, rz: 0.0782, zOff: 0.0, frontFlat: 0.0, glute: 0.0, quadFill: 0.002, cleft: 0.0, split: 0.0 },
    { y: 0.943, rx: 0.1318, rz: 0.0798, zOff: -0.0004, frontFlat: 0.0008, glute: 0.0018, quadFill: 0.0038, cleft: 0.12, split: 0.0 },
    { y: 0.937, rx: 0.1314, rz: 0.0792, zOff: -0.0006, frontFlat: 0.0012, glute: 0.0022, quadFill: 0.0045, cleft: 0.18, split: 0.0 },
    { y: 0.914, rx: 0.137, rz: 0.081, zOff: -0.0012, frontFlat: 0.002, glute: 0.004, quadFill: 0.007, cleft: 0.45, split: 0.0 },
    { y: 0.888, rx: 0.141, rz: 0.081, zOff: -0.0018, frontFlat: 0.003, glute: 0.005, quadFill: 0.009, cleft: 0.78, split: 0.08 },
    { y: 0.862, rx: 0.142, rz: 0.079, zOff: -0.002, frontFlat: 0.003, glute: 0.004, quadFill: 0.008, cleft: 0.66, split: 0.28 },
    { y: 0.84, rx: 0.142, rz: 0.076, zOff: -0.0016, frontFlat: 0.002, glute: 0.002, quadFill: 0.005, cleft: 0.32, split: 0.64 },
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
    const crotchEase = (Math.cos(alpha) < 0 ? 0.0095 : -0.0095) * crotchPull * wFactor;
    return { x: tx * (1 - crotchPull), z: tz + crotchEase };
  }

  function evalPelvXZ(level: PelvLevel, theta: number) {
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const rearF = cosT > 0 ? cosT * cosT : 0;
    const frontF = cosT < 0 ? cosT * cosT : 0;
    const sin2T = 2 * sinT * cosT;
    const cleftDip = -0.0024 * Math.exp(-(sinT * sinT) / 0.05) * rearF * level.cleft;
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

  function pelvSurfaceFrame(yNorm: number, theta: number, outOffset = 0) {
    const lv = samplePelvLevel(yNorm);
    const c = evalPelvXZ(lv, theta);
    const base = new THREE.Vector3(c.x, yNorm * hRatio, c.z);
    const dT = 0.008;
    const dY = 0.003;
    const pT1 = evalPelvXZ(lv, theta + dT);
    const pT0 = evalPelvXZ(lv, theta - dT);
    const tTheta = new THREE.Vector3(pT1.x - pT0.x, 0, pT1.z - pT0.z);
    if (tTheta.lengthSq() > 1e-14) tTheta.normalize();
    const yUp = clamp(yNorm + dY, crotchY, waistTopY);
    const yDn = clamp(yNorm - dY, crotchY, waistTopY);
    const pY1 = evalPelvXZ(samplePelvLevel(yUp), theta);
    const pY0 = evalPelvXZ(samplePelvLevel(yDn), theta);
    const tY = new THREE.Vector3(pY1.x - pY0.x, (yUp - yDn) * hRatio, pY1.z - pY0.z);
    if (tY.lengthSq() > 1e-14) tY.normalize();
    const n = new THREE.Vector3().crossVectors(tTheta, tY);
    if (n.lengthSq() < 1e-10) {
      n.set(-Math.sin(theta), 0, -Math.cos(theta));
    }
    n.normalize();
    return {
      pos: base.addScaledVector(n, outOffset),
      normal: n,
      rotY: Math.atan2(n.x, n.z),
    };
  }

  function pelvSurfacePoint(yNorm: number, theta: number, outOffset = 0): THREE.Vector3 {
    return pelvSurfaceFrame(yNorm, theta, outOffset).pos;
  }

  /**
   * Unified skinning weights shared identically by Pants_Denim, Pants_Cuff, and
   * Pants_SelvedgeRed so the lower trouser leg, rolled cuff, and selvedge ticker
   * deform as one continuous garment with zero separation during poses/animations.
   */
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

    const tKnee = smoothstep(pKnee.y + 0.065 * hRatio, pKnee.y - 0.065 * hRatio, y);
    // Smooth ankle weight transition strictly near the ankle joint so cuff & leg stay locked together
    const tAnkle = smoothstep(pAnkle.y + 0.022 * hRatio, pAnkle.y - 0.024 * hRatio, y);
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
  const ptB1 = new THREE.Vector3(0, (crotchY - 0.004) * hRatio, 0.023 * wFactor);
  const ptB2 = new THREE.Vector3(0, (crotchY - 0.0055) * hRatio, -0.001 * wFactor);
  const ptB3 = new THREE.Vector3(0, (crotchY - 0.004) * hRatio, -0.024 * wFactor);

  /**
   * Samples exact 3D point and outward surface normal along the continuous rolled
   * selvedge cuff profile so 3D twin crimson selvedge ticker ribbons hug the white
   * selvedge tape cleanly around the bottom fold, vertical wall, and top hem crown.
   */
  function sampleCuffProfile(
    rings: ReadonlyArray<PantsCuffRingSpec>,
    centerX: number,
    centerZ: number,
    side: number,
    ringFloat: number,
    theta: number
  ): { point: THREE.Vector3; normal: THREE.Vector3 } {
    const evalPt = (rf: number, th: number): THREE.Vector3 => {
      const maxIdx = rings.length - 1;
      const cRf = clamp(rf, 0, maxIdx);
      const i0 = Math.min(Math.floor(cRf), maxIdx - 1);
      const frac = cRf - i0;
      const a = rings[i0];
      const b = rings[i0 + 1];
      const y = a.y + (b.y - a.y) * frac;
      const rx = a.rx + (b.rx - a.rx) * frac;
      const rz = a.rz + (b.rz - a.rz) * frac;
      const rMod = evaluateCuffRadialMod(th, side, wFactor);
      const sinT = Math.sin(th);
      const cosT = Math.cos(th);
      return new THREE.Vector3(
        centerX - sinT * (rx + rMod),
        y,
        centerZ - cosT * (rz + rMod)
      );
    };

    const point = evalPt(ringFloat, theta);
    const epsT = 0.015;
    const epsR = 0.06;
    const tTheta = evalPt(ringFloat, theta + epsT).sub(evalPt(ringFloat, theta - epsT));
    const tRing = evalPt(ringFloat + epsR, theta).sub(evalPt(ringFloat - epsR, theta));
    if (tTheta.lengthSq() > 1e-14) tTheta.normalize();
    if (tRing.lengthSq() > 1e-14) tRing.normalize();
    // On outer wall (rings 2..7), increasing theta & increasing ringFloat gives outward normal via tTheta x tRing
    const normal = new THREE.Vector3().crossVectors(tTheta, tRing);
    if (normal.lengthSq() < 1e-10) {
      normal.set(-Math.sin(theta), 0, -Math.cos(theta));
    }
    normal.normalize();
    return { point, normal };
  }

  /**
   * Builds one beveled, contour-hugging 3D crimson selvedge ticker thread ribbon
   * wrapping cleanly over the pressed-open white selvedge outseam allowance.
   */
  function buildCurvedSelvedgeRibbon(
    rings: ReadonlyArray<PantsCuffRingSpec>,
    centerX: number,
    centerZ: number,
    side: number,
    dThetaOffset: number,
    halfThetaWidth: number,
    heightBoost: number
  ): THREE.BufferGeometry {
    const outseamTheta = side > 0 ? Math.PI * 1.5 : Math.PI * 0.5;
    const thetaCenter = outseamTheta + dThetaOffset;
    const rStart = 1.92; // cleanly wraps under bottom crease fold
    const rEnd = 7.18;   // cleanly tucks over top rolled hem crown
    const segV = 20;
    // 4-point softly beveled textile thread profile across ribbon width
    const profileU: ReadonlyArray<{ su: number; lift: number; uCoord: number }> = [
      { su: -1.0, lift: 0.00002, uCoord: 0.0 },
      { su: -0.45, lift: heightBoost, uCoord: 0.28 },
      { su: 0.45, lift: heightBoost, uCoord: 0.72 },
      { su: 1.0, lift: 0.00002, uCoord: 1.0 },
    ];
    const stride = profileU.length;
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];

    for (let iv = 0; iv <= segV; iv++) {
      const tv = iv / segV;
      const rf = rStart + (rEnd - rStart) * tv;
      // Gently taper ribbon height at very bottom & top tucks so ends melt cleanly into folds
      const endFade = smoothstep(0.0, 0.12, tv) * smoothstep(1.0, 0.88, tv);
      const liftScale = 0.35 + 0.65 * endFade;
      for (let iu = 0; iu < stride; iu++) {
        const pu = profileU[iu];
        const th = thetaCenter + pu.su * halfThetaWidth;
        const sample = sampleCuffProfile(rings, centerX, centerZ, side, rf, th);
        const finalLift = pu.lift * liftScale;
        const p = sample.point.addScaledVector(sample.normal, finalLift);
        pos.push(p.x, p.y, p.z);
        uvs.push(pu.uCoord, tv);
      }
    }

    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < stride - 1; iu++) {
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
    const isLeft = side === 1;
    const upIdx = isLeft ? BONE_IDX.LeftUpLeg : BONE_IDX.RightUpLeg;
    const legIdx = isLeft ? BONE_IDX.LeftLeg : BONE_IDX.RightLeg;
    const footIdx = isLeft ? BONE_IDX.LeftFoot : BONE_IDX.RightFoot;

    const pHip = bones[upIdx].pos;
    const pKnee = bones[legIdx].pos;
    const pAnkle = bones[footIdx].pos;
    const cuff = getPantsCuffMetrics(pAnkle.y, hRatio, wFactor);
    const { cuffTopY, cuffBotY, legBottomInsideY, cuffRings: cuffSpecs } = cuff;

    // Tailored slim-straight Japanese selvedge leg silhouette that descends DEEP inside
    // the rolled cuff and turns smoothly back upward as an inner lining sleeve so ZERO
    // see-through gap can ever expose the sock at any level, top-down, or low-angle view.
    const legDefs = [
      { y: 0.798 * hRatio, x: side * 0.075 * wFactor, z: 0.0, rx: 0.068, rz: 0.07, crease: 0.0007, vOv: null as number | null },
      { y: 0.756 * hRatio, x: side * 0.079 * wFactor, z: 0.001, rx: 0.0665, rz: 0.0685, crease: 0.0014, vOv: null },
      { y: pHip.y * 0.55 + pKnee.y * 0.45, x: pHip.x * 0.55 + pKnee.x * 0.45, z: 0.003, rx: 0.0615, rz: 0.0635, crease: 0.002, vOv: null },
      { y: pKnee.y + 0.055 * hRatio, x: pKnee.x, z: 0.006, rx: 0.0558, rz: 0.0578, crease: 0.0025, vOv: null },
      { y: pKnee.y, x: pKnee.x, z: 0.0075, rx: 0.0542, rz: 0.0568, crease: 0.003, vOv: null },
      { y: pKnee.y - 0.055 * hRatio, x: pKnee.x, z: 0.004, rx: 0.053, rz: 0.055, crease: 0.0024, vOv: null },
      { y: pKnee.y * 0.5 + pAnkle.y * 0.5, x: pAnkle.x, z: -0.001, rx: 0.0512, rz: 0.0538, crease: 0.0019, vOv: null },
      { y: cuffTopY + 0.052 * hRatio, x: pAnkle.x, z: -0.004, rx: 0.0498, rz: 0.0518, crease: 0.0016, vOv: null },
      // Subtle realistic 14oz denim stacking/break ripple right above the rolled cuff
      { y: cuffTopY + 0.015 * hRatio, x: pAnkle.x, z: -0.0048, rx: 0.0494, rz: 0.0516, crease: 0.0013, vOv: null },
      // Right at the top lip of the cuff (outer radius 0.0484 > cuff inner tuck 0.0470)
      { y: cuffTopY + 0.001 * hRatio, x: pAnkle.x, z: -0.005, rx: 0.0484, rz: 0.0504, crease: 0.0004, vOv: 0.024 },
      // Continues straight down INSIDE the rolled cuff (watertight overlap — zero slit!)
      { y: cuffTopY - 0.011 * hRatio, x: pAnkle.x, z: -0.005, rx: 0.0476, rz: 0.0496, crease: 0.0, vOv: 0.015 },
      { y: cuffBotY + 0.006 * hRatio, x: pAnkle.x, z: -0.005, rx: 0.0468, rz: 0.0488, crease: 0.0, vOv: 0.01 },
      { y: legBottomInsideY, x: pAnkle.x, z: -0.005, rx: 0.0444, rz: 0.0464, crease: 0.0, vOv: 0.008 },
      // Turns smoothly upward inside the leg opening as dark interior denim lining (outside sock rx=0.0375)
      { y: cuffBotY + 0.004 * hRatio, x: pAnkle.x, z: -0.005, rx: 0.0432, rz: 0.0452, crease: 0.0, vOv: 0.008 },
      { y: cuffTopY + 0.024 * hRatio, x: pAnkle.x, z: -0.005, rx: 0.04, rz: 0.0422, crease: 0.0, vOv: 0.008 },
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
      const vCoord = ld.vOv !== null ? ld.vOv : yNormToPantsV(ld.y / hRatio);
      const rx = ld.rx * wFactor;
      const rz = ld.rz * wFactor;
      const row: number[] = [];
      for (let i = 0; i < slotDefs.length; i++) {
        const sd = slotDefs[i];
        const cAdd = ld.crease > 0 ? Math.sin(sd.a * 3 + (jIdx + 1) * 1.7) * ld.crease : 0;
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

    // Sculpted 10-ring x 36-segment rolled Japanese selvedge cuff
    // Start arc at the medial inseam so u = 0.50 is ALWAYS the exact lateral outseam
    // on BOTH left (theta = 1.5*PI) and right (theta = 0.5*PI) cuffs!
    const cuffArcStart = isLeft ? Math.PI * 0.5 : Math.PI * 1.5;
    const cuffLoftRings = cuffSpecs.map((cr) => ({
      center: new THREE.Vector3(pAnkle.x, cr.y, -0.005),
      rx: cr.rx,
      rz: cr.rz,
      shapeFn: (theta: number) => ({
        rxMul: 1,
        rzMul: 1,
        radialAdd: evaluateCuffRadialMod(theta, side, wFactor),
      }),
    }));
    const cuffGeo = createOrganicLoft(cuffLoftRings, 36, {
      arcStart: cuffArcStart,
      arcLength: Math.PI * 2,
    });
    attachSkinWeights(cuffGeo, (x, y) => computeJeansWeights(x, y, side));
    accentParts.push({ geo: cuffGeo, type: 'cuff' });

    // Authentic pressed-open Japanese Red-Line Selvedge ("Akamimi"):
    // Twin curved 3D crimson selvedge ticker ribbons flanking the central pressed-open
    // white selvedge outseam groove, wrapping cleanly from bottom crease to top hem crown.
    [-0.056, 0.056].forEach((dThetaOff) => {
      const redRibbon = buildCurvedSelvedgeRibbon(
        cuffSpecs,
        pAnkle.x,
        -0.005,
        side,
        dThetaOff,
        0.0155,
        0.00052
      );
      attachSkinWeights(redRibbon, (x, y) => computeJeansWeights(x, y, side));
      accentParts.push({ geo: redRibbon, type: 'red' });
    });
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

  // 5 Sculpted 3D Curved Denim Belt Loops around the waistband
  function buildCurvedBeltLoop(thetaCenter: number): THREE.BufferGeometry {
    const segU = 4;
    const segV = 6;
    const stride = segU + 1;
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    const halfTheta = 0.044;
    const yMin = 0.9355;
    const yMax = 0.9632;

    for (let iv = 0; iv <= segV; iv++) {
      const tv = iv / segV;
      const yNorm = yMin + (yMax - yMin) * tv;
      // Arched strap: tucked flush at top/bottom bar-tacks, raised 3.2mm across center
      const archV = Math.sin(tv * Math.PI);
      const liftCenter = 0.0003 + 0.0032 * Math.pow(archV, 0.72);
      for (let iu = 0; iu <= segU; iu++) {
        const tu = iu / segU;
        const su = tu * 2 - 1;
        const edgeBevel = 1 - Math.pow(Math.abs(su), 2.4) * 0.55;
        const theta = thetaCenter + su * halfTheta;
        const pt = pelvSurfacePoint(yNorm, theta, liftCenter * edgeBevel);
        pos.push(pt.x, pt.y, pt.z);
        // Map into clean denim waistband zone of pantsTexture
        const uTex = (((theta / (Math.PI * 2)) % 1) + 1) % 1;
        uvs.push(uTex, yNormToPantsV(yNorm));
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

  [0.0, Math.PI * 0.48, Math.PI - 0.44, Math.PI + 0.44, Math.PI * 1.52].forEach((loopTheta) => {
    const loopGeo = buildCurvedBeltLoop(loopTheta);
    attachSkinWeights(loopGeo, (x, y) => computeJeansWeights(x, y, 0));
    denimParts.push(loopGeo);
  });

  // Authentic Jeans Hardware: Front Waistband Metal Shank Button + 6 Front/Coin Pocket Rivets
  const topBtnFrame = pelvSurfaceFrame(0.952, Math.PI + 0.015, 0.0022);
  const topBtn = new THREE.CylinderGeometry(0.0068, 0.0064, 0.0032, 14);
  topBtn.rotateX(Math.PI / 2);
  topBtn.rotateY(topBtnFrame.rotY);
  topBtn.translate(topBtnFrame.pos.x, topBtnFrame.pos.y, topBtnFrame.pos.z);
  attachSkinWeights(topBtn, (x, y) => computeJeansWeights(x, y, 0));
  hardwareParts.push(topBtn);

  const rivetSpecs: ReadonlyArray<{ yNorm: number; theta: number }> = [
    // Right front scoop pocket upper & side rivets
    { yNorm: 0.934, theta: Math.PI * 0.785 },
    { yNorm: 0.892, theta: Math.PI * 0.545 },
    // Left front scoop pocket upper & side rivets
    { yNorm: 0.934, theta: Math.PI * 1.215 },
    { yNorm: 0.892, theta: Math.PI * 1.455 },
    // Right coin/watch pocket corner rivets
    { yNorm: 0.927, theta: Math.PI * 0.625 },
    { yNorm: 0.927, theta: Math.PI * 0.72 },
  ];
  for (const rs of rivetSpecs) {
    const rFrame = pelvSurfaceFrame(rs.yNorm, rs.theta, 0.0014);
    const rivet = new THREE.CylinderGeometry(0.0028, 0.0031, 0.002, 10);
    rivet.rotateX(Math.PI / 2);
    rivet.rotateY(rFrame.rotY);
    rivet.translate(rFrame.pos.x, rFrame.pos.y, rFrame.pos.z);
    attachSkinWeights(rivet, (x, y) => computeJeansWeights(x, y, 0));
    hardwareParts.push(rivet);
  }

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
    const halfTheta = 0.19;
    const yMin = 0.937;
    const yMax = 0.9615;
    for (let iv = 0; iv <= segV; iv++) {
      const tv = iv / segV;
      const yNorm = yMin + (yMax - yMin) * tv;
      const eV = Math.min(tv, 1 - tv);
      for (let iu = 0; iu <= segU; iu++) {
        const tu = iu / segU;
        const theta = thetaCenter + (tu * 2 - 1) * halfTheta;
        const eU = Math.min(tu, 1 - tu);
        const bevel = smoothstep(0.0, 0.18, Math.min(eU, eV));
        const pt = pelvSurfacePoint(yNorm, theta, 0.0003 + 0.0016 * bevel);
        pos.push(pt.x, pt.y, pt.z);
        // Flip horizontal UV so stamped text reads left-to-right when viewed from behind (-Z)
        uvs.push(1 - tu, tv);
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
    hardwareParts,
  };
}
