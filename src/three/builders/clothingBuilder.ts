import * as THREE from 'three';
import { BONE_IDX } from '../../types/avatar';
import { clamp, smoothstep } from '../../utils/math';
import {
  attachSkinWeights,
  createOrganicLoft,
  mergeSkinnedGeometries,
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

/**
 * Pure parametric evaluator for natural 14oz denim jacket sleeve cloth folds:
 * - Pronounced inner-elbow (cubital fossa) horizontal-diagonal compression creases
 * - Subtle outer-elbow rounded cap fullness + diagonal side tension folds
 * - Realistic forearm stacking break ripples just above the stiff wrist cuff
 * Biased gently outward so folds catch studio light without clipping the arm skin beneath.
 */
export function evaluateSleeveFoldMod(
  theta: number,
  elbowProx: number,
  cuffProx: number,
  ringPhase: number,
  side: number,
  wFactor: number
): number {
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  // In sleeve loft coordinates, localZ = -cosT * rz, so cosT < 0 is front/inner elbow (+Z)
  const innerMask = smoothstep(-0.2, 0.85, -cosT);
  const outerMask = smoothstep(-0.1, 0.85, cosT);

  const innerElbowCrease =
    (0.0014 + Math.cos(ringPhase * Math.PI + sinT * 1.35) * 0.0038) * elbowProx * innerMask;
  const sideElbowTension = Math.sin(theta * 2 + ringPhase * 1.8 * side) * 0.0017 * elbowProx;
  const outerElbowCap = 0.0016 * elbowProx * outerMask;
  const cuffStack =
    (0.0015 + Math.cos(ringPhase * Math.PI * 1.15 + sinT * 1.1) * 0.0022) * cuffProx;

  return (innerElbowCrease + sideElbowTension + outerElbowCap + cuffStack) * wFactor;
}

/**
 * Pure parametric evaluator for natural 14oz selvedge jeans leg cloth folds:
 * - Behind-knee diagonal honeycomb creases (cosA > 0, popliteal fossa)
 * - Front knee cap drape projection & soft upper/lower drape ripples (cosA < 0)
 * - Subtle upper-thigh hip whiskers continuing from front fly
 * - Realistic 14oz denim ankle-stacking ripples right above the rolled cuff
 * - Subtle pressed-open lateral outseam welt ridge matching evaluateCuffRadialMod
 * Strictly returns 0 at/below cuffTopYNorm + 0.002 so watertight cuff interlock never shifts.
 */
export function evaluatePantsLegFoldMod(
  alpha: number,
  yNorm: number,
  kneeYNorm: number,
  cuffTopYNorm: number,
  side: number,
  wFactor: number
): number {
  if (yNorm <= cuffTopYNorm + 0.002) return 0;

  const sinA = Math.sin(alpha);
  const cosA = Math.cos(alpha);
  const frontMask = smoothstep(-0.12, 0.88, -cosA);
  const backMask = smoothstep(-0.12, 0.88, cosA);

  const dyKnee = yNorm - kneeYNorm;
  const kneeProx = 1 - smoothstep(0.012, 0.09, Math.abs(dyKnee));

  // Behind-knee honeycomb chevron pleats (hachinosu) — crisp sculptural relief catching 3/4 rim light
  const honeycomb =
    (0.001 + Math.cos(dyKnee * 104 + Math.abs(sinA) * 2.1) * 0.0042) * kneeProx * backMask;

  // Front knee rounded drape + upper/lower soft fold waves
  const kneeCap = 0.0021 * Math.exp(-(dyKnee * dyKnee) / 0.0013);
  const frontDrape = (kneeCap + Math.sin(dyKnee * 74) * 0.0021) * kneeProx * frontMask;

  // Subtle diagonal upper-thigh whiskers continuing down from pelvis fly
  const hipProx = smoothstep(0.72, 0.77, yNorm) * (1 - smoothstep(0.795, 0.822, yNorm));
  const whiskers = Math.sin((yNorm - 0.775) * 115 + side * sinA * 2.4) * 0.0015 * hipProx * frontMask;

  // 14oz denim stacking folds right above the rolled selvedge cuff
  const stackProx =
    smoothstep(cuffTopYNorm + 0.004, cuffTopYNorm + 0.017, yNorm) *
    (1 - smoothstep(cuffTopYNorm + 0.056, cuffTopYNorm + 0.088, yNorm));
  const cuffStack =
    (0.0011 + Math.sin((yNorm - cuffTopYNorm) * 135 + sinA * 1.2) * 0.0019) * stackProx;

  // Subtle lateral outseam seam welt matching cuff outseam ridge
  const outseamAlpha = side > 0 ? Math.PI * 1.5 : Math.PI * 0.5;
  let dAlpha = alpha - outseamAlpha;
  while (dAlpha > Math.PI) dAlpha -= Math.PI * 2;
  while (dAlpha < -Math.PI) dAlpha += Math.PI * 2;
  const outseamRidge =
    0.0008 *
    Math.exp(-(dAlpha * dAlpha) / 0.025) *
    smoothstep(cuffTopYNorm + 0.002, cuffTopYNorm + 0.02, yNorm);

  return (honeycomb + frontDrape + whiskers + cuffStack + outseamRidge) * wFactor;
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
    // Bottom waistband hem band (y: 0.936..0.968) with stitched waist seam groove at 0.974
    { y: 0.936, rx: 0.1525, rz: 0.1005, zOff: -0.0005, rearEase: 0.0042, quadEase: 0.0046 },
    { y: 0.968, rx: 0.1526, rz: 0.1008, zOff: 0.0, rearEase: 0.0032, quadEase: 0.0034 },
    { y: 0.974, rx: 0.1508, rz: 0.0996, zOff: 0.0002, rearEase: 0.0028, quadEase: 0.0028 },
    // Waist gather & lower torso drape rings
    { y: 1.015, rx: 0.1522, rz: 0.1006, zOff: 0.0007, rearEase: 0.0018, quadEase: 0.0018 },
    { y: 1.07, rx: 0.1538, rz: 0.1014, zOff: 0.0012, rearEase: 0.0007, quadEase: 0.0008 },
    { y: 1.135, rx: 0.1592, rz: 0.1046, zOff: 0.0017, rearEase: 0.0002, quadEase: 0.0002 },
    { y: 1.19, rx: 0.165, rz: 0.1078, zOff: 0.002, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.258, rx: 0.172, rz: 0.1098, zOff: 0.002, rearEase: 0.0, quadEase: 0.0 },
    // Horizontal Type III yoke felled-seam welt at y = 1.305
    { y: 1.305, rx: 0.1725, rz: 0.1086, zOff: 0.002, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.34, rx: 0.165, rz: 0.103, zOff: 0.002, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.368, rx: 0.1495, rz: 0.0948, zOff: 0.002, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.39, rx: 0.1305, rz: 0.0856, zOff: 0.002, rearEase: 0.0, quadEase: 0.0 },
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

  const arcOpts = jacketOpen
    ? { arcStart: Math.PI * 1.18, arcLength: Math.PI * 1.64 }
    : { arcStart: 0, arcLength: Math.PI * 2 };

  const jRings = jProfile.map((p, ringIdx) => ({
    center: new THREE.Vector3(0, p.y * hRatio, p.zOff * wFactor),
    rx: p.rx * wFactor,
    rz: p.rz * wFactor,
    shapeFn: (theta: number, _v: number, sinT: number, cosT: number) => {
      let extra = 0;
      if (ringIdx > 0) {
        // Natural lower-waist & side gather folds right above the waistband (biased outward to prevent inner-shirt clipping)
        const waistProx =
          smoothstep(0.972, 1.005, p.y) * (1 - smoothstep(1.11, 1.24, p.y));
        const sideBackMask = 0.45 + 0.55 * Math.max(sinT * sinT, cosT > 0 ? cosT : 0);
        const waistFold =
          waistProx > 0
            ? (0.001 + Math.sin(theta * 5 + (p.y - 0.97) * 26) * 0.0018 + Math.cos(theta * 9 - p.y * 18) * 0.0007) *
              waistProx *
              sideBackMask
            : 0;

        // Subtle mid-torso cloth undulation
        const midProx =
          smoothstep(1.04, 1.12, p.y) * (1 - smoothstep(1.27, 1.355, p.y));
        const midFold = midProx > 0 ? (0.0005 + Math.sin(theta * 6 + p.y * 14) * 0.0011) * midProx : 0;

        // Raised front button placket edge thickness (2.4mm)
        let placketBump = 0;
        if (p.y < 1.398) {
          if (jacketOpen) {
            const dLeft = Math.abs(theta - arcOpts.arcStart);
            const dRight = Math.abs(theta - (arcOpts.arcStart + arcOpts.arcLength));
            const edgeDist = Math.min(dLeft, dRight);
            placketBump = 0.0024 * (1 - smoothstep(0.05, 0.14, edgeDist));
          } else {
            let dFront = theta - Math.PI;
            while (dFront > Math.PI) dFront -= Math.PI * 2;
            while (dFront < -Math.PI) dFront += Math.PI * 2;
            placketBump = 0.0024 * (1 - smoothstep(0.04, 0.12, Math.abs(dFront)));
          }
        }

        // Subtle yoke felled-seam welt at y = 1.305
        const yokeRidge = 0.0011 * Math.exp(-Math.pow((p.y - 1.305) / 0.012, 2));

        extra = (waistFold + midFold + placketBump + yokeRidge) * wFactor;
      }
      return { rxMul: 1, rzMul: 1, radialAdd: evalJacketRadialAdd(p, sinT, cosT) + extra };
    },
  }));

  const bodyShell = createOrganicLoft(jRings, 48, arcOpts);
  // Map bodyShell UVs cleanly into Zone A (u: 0..0.58) with exact height-proportional v so yoke & waistband stitches align 1:1
  const bodyUv = bodyShell.attributes.uv;
  const bodyStride = 49;
  for (let r = 0; r < jProfile.length; r++) {
    const vMapped =
      r === 0 ? 0.004 : clamp((jProfile[r].y - 0.934) / (1.41 - 0.934), 0.006, 0.994);
    for (let s = 0; s <= 48; s++) {
      const vi = r * bodyStride + s;
      bodyUv.setXY(vi, (s / 48) * 0.58, vMapped);
    }
  }
  bodyUv.needsUpdate = true;
  attachSkinWeights(bodyShell, (x, y, z) => computeTorsoWeights(x, y, z, hRatio, wFactor));
  parts.push(bodyShell);

  // Sculpted 3D Folded Type III Trucker Spread Collar (inner neck stand + rolled crest + flared outer leaf + front collar tips + solid underside return)
  const collarSegs = 48;
  const collarRingCount = 9;
  const colPos: number[] = [];
  const colUvs: number[] = [];
  const colIdx: number[] = [];

  // Precomputed cross-section UV v values inside Zone C1 (v: 0.52..0.98)
  // Ring 3 (rolled crest) -> v = 0.745 (canvasY = 0.255); Ring 6 (outer stitched edge) -> v = 0.888 (canvasY = 0.112)
  const collarRingV = [0.52, 0.60, 0.68, 0.745, 0.80, 0.845, 0.888, 0.925, 0.975];

  for (let r = 0; r < collarRingCount; r++) {
    const vTex = collarRingV[r];
    for (let s = 0; s <= collarSegs; s++) {
      const frac = s / collarSegs;
      const theta = arcOpts.arcStart + frac * arcOpts.arcLength;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      const frontMask = smoothstep(-0.18, 0.92, -cosT);
      const sideMask = sinT * sinT;
      // Front spread-collar pointed tips near open edges (or flanking center front when closed)
      const tipDist = jacketOpen
        ? Math.min(frac, 1 - frac)
        : Math.abs(frac - 0.5);
      const tipProx = Math.pow(Math.max(0, 1 - tipDist / (jacketOpen ? 0.19 : 0.13)), 1.3);

      let yNorm = 1.404;
      let rx = 0.082;
      let rz = 0.068;
      let drapeLift = 0;

      if (r === 0) {
        // Inner neckline base seam
        yNorm = 1.403;
        rx = 0.08;
        rz = 0.067;
      } else if (r === 1) {
        // Lower inner collar stand
        yNorm = 1.422 - 0.01 * frontMask;
        rx = 0.071;
        rz = 0.06;
      } else if (r === 2) {
        // Upper inner collar stand
        yNorm = 1.438 - 0.016 * frontMask;
        rx = 0.068;
        rz = 0.058;
      } else if (r === 3) {
        // Rolled denim fold crest
        yNorm = 1.442 - 0.017 * frontMask;
        rx = 0.074 + 0.004 * sideMask;
        rz = 0.063;
      } else if (r === 4) {
        // Outer collar fold shoulder
        yNorm = 1.435 - 0.018 * frontMask;
        rx = 0.084 + 0.007 * sideMask;
        rz = 0.069;
      } else if (r === 5) {
        // Mid outer collar leaf sweeping clearly outward over shoulders & clavicles
        yNorm = 1.414 - 0.02 * frontMask - 0.009 * tipProx;
        rx = 0.101 + 0.011 * sideMask + 0.008 * tipProx;
        rz = 0.0735 + 0.01 * frontMask + 0.004 * tipProx;
        drapeLift = 0.0056;
      } else if (r === 6) {
        // Outer spread-collar hem edge (perimeter topstitched lip + distinct pointed front collar tips)
        yNorm = 1.394 - 0.02 * frontMask - 0.023 * tipProx;
        rx = 0.112 + 0.013 * sideMask + 0.012 * tipProx;
        rz = 0.076 + 0.015 * frontMask + 0.007 * tipProx;
        drapeLift = 0.0068;
      } else if (r === 7) {
        // Rounded 14oz denim edge thickness bevel
        yNorm = 1.392 - 0.02 * frontMask - 0.023 * tipProx;
        rx = 0.11 + 0.012 * sideMask + 0.011 * tipProx;
        rz = 0.0745 + 0.014 * frontMask + 0.006 * tipProx;
        drapeLift = 0.0052;
      } else {
        // Underside return tuck so folded collar leaf looks solid 3D from below
        yNorm = 1.403 - 0.016 * frontMask - 0.012 * tipProx;
        rx = 0.095 + 0.006 * sideMask;
        rz = 0.07 + 0.007 * frontMask;
        drapeLift = 0.0024;
      }

      // Guarantee outer collar leaf drapes cleanly OVER the jacket shoulder/yoke without clipping
      // while keeping back rz <= 0.0775 so it stays tucked cleanly beneath the long hair canopy
      if (drapeLift > 0) {
        const bodyP = sampleProfileAtY(jOuterProfile, yNorm);
        const bodyRad = evalJacketRadialAdd(bodyP, sinT, cosT) / Math.max(wFactor, 1e-4);
        rx = Math.max(rx, bodyP.rx + bodyRad + drapeLift);
        const backCapRz = cosT > 0.35 ? 0.0775 : 0.115;
        rz = Math.min(backCapRz, Math.max(rz, bodyP.rz + bodyRad + drapeLift));
      }

      const px = -sinT * rx * wFactor;
      const py = yNorm * hRatio;
      const pz = 0.002 * wFactor - cosT * rz * wFactor;
      colPos.push(px, py, pz);
      colUvs.push(0.86 + frac * 0.13, vTex);
    }
  }

  const colStride = collarSegs + 1;
  for (let r = 0; r < collarRingCount - 1; r++) {
    for (let s = 0; s < collarSegs; s++) {
      const a = r * colStride + s;
      const b = a + 1;
      const c = (r + 1) * colStride + s;
      const d = c + 1;
      // Outward-facing normals across the rolled top crest & folded-down outer spread collar leaf
      colIdx.push(a, d, b, a, c, d);
    }
  }

  const jacketCollarGeo = new THREE.BufferGeometry();
  jacketCollarGeo.setAttribute('position', new THREE.Float32BufferAttribute(colPos, 3));
  jacketCollarGeo.setAttribute('uv', new THREE.Float32BufferAttribute(colUvs, 2));
  jacketCollarGeo.setIndex(colIdx);
  jacketCollarGeo.computeVertexNormals();
  attachSkinWeights(jacketCollarGeo, (_x, y) => {
    const tNeck = smoothstep(1.395 * hRatio, 1.442 * hRatio, y);
    return [
      [BONE_IDX.Spine2, 0.82 - 0.22 * tNeck],
      [BONE_IDX.Neck, 0.18 + 0.22 * tNeck],
    ];
  });
  parts.push(jacketCollarGeo);

  function buildCurvedJacketPatch(
    yMin: number,
    yMax: number,
    thetaCenter: number,
    halfTheta: number,
    maxOut: number,
    edgeOut: number,
    segU = 6,
    segV = 4,
    centerBottomDip = 0
  ): THREE.BufferGeometry {
    const pos: number[] = [];
    const uvs: number[] = [];
    const idx: number[] = [];
    const stride = segU + 1;
    for (let iv = 0; iv <= segV; iv++) {
      const tv = iv / segV;
      const edgeV = Math.min(tv, 1 - tv);
      for (let iu = 0; iu <= segU; iu++) {
        const tu = iu / segU;
        const theta = thetaCenter + (tu * 2 - 1) * halfTheta;
        const vPoint = centerBottomDip * (1 - Math.abs(tu * 2 - 1)) * (1 - tv);
        const yNorm = yMin - vPoint + (yMax - yMin + vPoint) * tv;
        const edgeU = Math.min(tu, 1 - tu);
        const insetMask = smoothstep(0.0, 0.18, Math.min(edgeU, edgeV));
        const off = edgeOut + (maxOut - edgeOut) * insetMask;
        const sp = surfacePoint(yNorm, theta, off);
        pos.push(sp.pos.x, sp.pos.y, sp.pos.z);
        // Map cleanly into Zone C2 (u: 0.862..0.988, v: 0.024..0.476) with perimeter double-needle stitching
        uvs.push(0.862 + tu * 0.126, 0.024 + tv * 0.452);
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
    const pocket = buildCurvedJacketPatch(1.224, 1.288, pocketTheta, 0.175, 0.0074, 0.002, 6, 4);
    attachSkinWeights(pocket, (x, y, z) => computeTorsoWeights(x, y, z, hRatio, wFactor));
    parts.push(pocket);

    // Authentic Type III pointed chest pocket flap (subtle V-point dip at bottom center)
    const flap = buildCurvedJacketPatch(1.274, 1.298, pocketTheta, 0.19, 0.0102, 0.0034, 8, 3, 0.0075);
    attachSkinWeights(flap, (x, y, z) => computeTorsoWeights(x, y, z, hRatio, wFactor));
    parts.push(flap);

    const pBtnSurf = surfacePoint(1.282, pocketTheta, 0.0112);
    const pBtn = new THREE.CylinderGeometry(0.005, 0.005, 0.0035, 10);
    pBtn.rotateX(Math.PI / 2);
    pBtn.rotateY(pBtnSurf.rotY);
    pBtn.translate(pBtnSurf.pos.x, pBtnSurf.pos.y, pBtnSurf.pos.z);
    attachSkinWeights(pBtn, (x, y, z) => computeTorsoWeights(x, y, z, hRatio, wFactor));
    hardwareParts.push(pBtn);

    const tabTheta = side * 0.96;
    const tab = buildCurvedJacketPatch(0.954, 0.976, tabTheta, 0.175, 0.006, 0.0016, 6, 2);
    attachSkinWeights(tab, (x, y, z) => computeTorsoWeights(x, y, z, hRatio, wFactor));
    parts.push(tab);

    [-0.08, 0.08].forEach((dTheta) => {
      const bSurf = surfacePoint(0.965, tabTheta + dTheta, 0.007);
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
      elbowProx: number;
      cuffProx: number;
      vTex: number;
      w: SkinWeightPair[] | null;
    }> = [
      {
        p: new THREE.Vector3(side * 0.12 * wFactor, 1.345 * hRatio, -0.001),
        rx: 0.044 * wFactor,
        rz: 0.052 * wFactor,
        d: new THREE.Vector3(side * 0.92, -0.39, 0).normalize(),
        elbowProx: 0,
        cuffProx: 0,
        vTex: 0.02,
        w: [
          [BONE_IDX.Spine2, 0.68],
          [armBones.sh, 0.32],
        ],
      },
      {
        p: new THREE.Vector3(side * 0.144 * wFactor, 1.342 * hRatio, -0.002),
        rx: 0.049 * wFactor,
        rz: 0.055 * wFactor,
        d: new THREE.Vector3(side * 0.82, -0.57, 0).normalize(),
        elbowProx: 0,
        cuffProx: 0,
        vTex: 0.07,
        w: [
          [BONE_IDX.Spine2, 0.3],
          [armBones.sh, 0.46],
          [armBones.arm, 0.24],
        ],
      },
      {
        p: new THREE.Vector3(side * 0.165 * wFactor, 1.337 * hRatio, -0.003),
        rx: 0.051 * wFactor,
        rz: 0.053 * wFactor,
        d: new THREE.Vector3(side * 0.7, -0.71, 0).normalize(),
        elbowProx: 0,
        cuffProx: 0,
        vTex: 0.12,
        w: [
          [BONE_IDX.Spine2, 0.08],
          [armBones.sh, 0.34],
          [armBones.arm, 0.58],
        ],
      },
      {
        p: pSh.clone().lerp(pEl, 0.09),
        rx: 0.052 * wFactor,
        rz: 0.051 * wFactor,
        d: new THREE.Vector3(side * 0.58, -0.81, 0).normalize(),
        elbowProx: 0,
        cuffProx: 0,
        vTex: 0.17,
        w: [
          [armBones.sh, 0.15],
          [armBones.arm, 0.85],
        ],
      },
      {
        p: pSh.clone().lerp(pEl, 0.26),
        rx: 0.052 * wFactor,
        rz: 0.049 * wFactor,
        d: dirUp,
        elbowProx: 0.14,
        cuffProx: 0,
        vTex: 0.25,
        w: null,
      },
      {
        p: pSh.clone().lerp(pEl, 0.52),
        rx: 0.05 * wFactor,
        rz: 0.047 * wFactor,
        d: dirUp,
        elbowProx: 0.28,
        cuffProx: 0,
        vTex: 0.35,
        w: null,
      },
      // Denser anatomical elbow crease rings (upper approach -> cubital fold core -> lower exit)
      {
        p: pSh.clone().lerp(pEl, 0.72),
        rx: 0.0492 * wFactor,
        rz: 0.0462 * wFactor,
        d: dirUp,
        elbowProx: 0.62,
        cuffProx: 0,
        vTex: 0.43,
        w: null,
      },
      {
        p: pSh.clone().lerp(pEl, 0.87),
        rx: 0.0488 * wFactor,
        rz: 0.0458 * wFactor,
        d: dirUp,
        elbowProx: 0.9,
        cuffProx: 0,
        vTex: 0.49,
        w: null,
      },
      {
        p: pEl,
        rx: 0.0484 * wFactor,
        rz: 0.0454 * wFactor,
        d: dirUp.clone().add(dirLow).normalize(),
        elbowProx: 1.0,
        cuffProx: 0,
        vTex: 0.545,
        w: null,
      },
      {
        p: pEl.clone().lerp(pWr, 0.12),
        rx: 0.0472 * wFactor,
        rz: 0.0442 * wFactor,
        d: dirLow,
        elbowProx: 0.86,
        cuffProx: 0,
        vTex: 0.59,
        w: null,
      },
      {
        p: pEl.clone().lerp(pWr, 0.26),
        rx: 0.0458 * wFactor,
        rz: 0.0428 * wFactor,
        d: dirLow,
        elbowProx: 0.52,
        cuffProx: 0,
        vTex: 0.64,
        w: null,
      },
      {
        p: pEl.clone().lerp(pWr, 0.48),
        rx: 0.0434 * wFactor,
        rz: 0.0408 * wFactor,
        d: dirLow,
        elbowProx: 0.18,
        cuffProx: 0.25,
        vTex: 0.72,
        w: null,
      },
      // Forearm 14oz denim stacking ripples just above the stiff wrist cuff
      {
        p: pEl.clone().lerp(pWr, 0.68),
        rx: 0.0414 * wFactor,
        rz: 0.0392 * wFactor,
        d: dirLow,
        elbowProx: 0,
        cuffProx: 0.85,
        vTex: 0.79,
        w: null,
      },
      {
        p: pEl.clone().lerp(pWr, 0.82),
        rx: 0.0412 * wFactor,
        rz: 0.039 * wFactor,
        d: dirLow,
        elbowProx: 0,
        cuffProx: 0.92,
        vTex: 0.84,
        w: null,
      },
      // Tailored stiff wrist cuff band (aligned 1:1 with Zone B cuff seam at vTex = 0.865..0.968)
      {
        p: pEl.clone().lerp(pWr, 0.87),
        rx: 0.0422 * wFactor,
        rz: 0.0402 * wFactor,
        d: dirLow,
        elbowProx: 0,
        cuffProx: 0,
        vTex: 0.865,
        w: null,
      },
      {
        p: pEl.clone().lerp(pWr, 0.97),
        rx: 0.0406 * wFactor,
        rz: 0.0386 * wFactor,
        d: dirLow,
        elbowProx: 0,
        cuffProx: 0,
        vTex: 0.968,
        w: null,
      },
      {
        p: pEl.clone().lerp(pWr, 0.96),
        rx: 0.024 * wFactor,
        rz: 0.028 * wFactor,
        d: dirLow,
        elbowProx: 0,
        cuffProx: 0,
        vTex: 0.988,
        w: null,
      },
    ];

    const radialSegs = 28;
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
          radialAdd: evaluateSleeveFoldMod(theta, sp.elbowProx, sp.cuffProx, idx, side, wFactor),
        }),
      };
    });

    const slGeo = createOrganicLoft(slRings, radialSegs, { capBottom: true });
    // Remap sleeve UVs cleanly into Zone B (u: 0.60..0.84) with exact ring vTex alignment
    const slUv = slGeo.attributes.uv;
    const vertsPerRing = radialSegs + 1;
    const totalRingVerts = sleevePts.length * vertsPerRing;
    for (let r = 0; r < sleevePts.length; r++) {
      const vt = sleevePts[r].vTex;
      for (let s = 0; s <= radialSegs; s++) {
        const vi = r * vertsPerRing + s;
        slUv.setXY(vi, 0.6 + (s / radialSegs) * 0.24, vt);
      }
    }
    if (slUv.count > totalRingVerts) {
      slUv.setXY(totalRingVerts, 0.72, 0.02);
    }
    slUv.needsUpdate = true;

    attachSkinWeights(slGeo, (x, y, z, vertIdx) => {
      const rIdx = vertIdx < totalRingVerts ? Math.floor(vertIdx / vertsPerRing) : 0;
      const explicitW = sleevePts[clamp(rIdx, 0, sleevePts.length - 1)].w;
      if (explicitW) return explicitW;

      const v = new THREE.Vector3(x, y, z);
      const dFromEl = v.clone().sub(pEl).dot(dirLow);
      const dFromWr = v.clone().sub(pWr).dot(dirLow);
      const tFore = smoothstep(-0.046, 0.046, dFromEl);
      const tHand = smoothstep(-0.024, 0.02, dFromWr);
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
    // Subtle 3D front hip whiskering (hige) radiating outward from the front fly (y: 0.85..0.928)
    const whiskerProx =
      smoothstep(0.848, 0.875, level.y) * (1 - smoothstep(0.916, 0.936, level.y));
    const hipWhisker =
      whiskerProx > 0 && cosT < -0.15
        ? (0.0005 + Math.sin((level.y - 0.89) * 140 - Math.abs(sinT) * 3.1) * 0.0014) *
          whiskerProx *
          frontF
        : 0;
    const radAdd =
      (level.glute * rearF -
        level.frontFlat * frontF +
        level.quadFill * sin2T * sin2T +
        cleftDip +
        hipWhisker) *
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

    // Tailored slim-straight Japanese selvedge leg silhouette with denser rings around the knee
    // (front drape + behind-knee honeycombs) and lower-leg cuff stacking ripples, descending DEEP
    // inside the rolled cuff so ZERO see-through gap can ever expose the sock.
    const legDefs = [
      { y: 0.798 * hRatio, x: side * 0.075 * wFactor, z: 0.0, rx: 0.068, rz: 0.07, vOv: null as number | null },
      { y: 0.756 * hRatio, x: side * 0.079 * wFactor, z: 0.001, rx: 0.0665, rz: 0.0685, vOv: null },
      { y: pHip.y * 0.55 + pKnee.y * 0.45, x: pHip.x * 0.55 + pKnee.x * 0.45, z: 0.003, rx: 0.0615, rz: 0.0635, vOv: null },
      // Denser anatomical knee rings for crisp 3D front knee drape & behind-knee honeycombs
      { y: pKnee.y + 0.072 * hRatio, x: pKnee.x, z: 0.0052, rx: 0.0566, rz: 0.0586, vOv: null },
      { y: pKnee.y + 0.034 * hRatio, x: pKnee.x, z: 0.0066, rx: 0.0552, rz: 0.0574, vOv: null },
      { y: pKnee.y, x: pKnee.x, z: 0.0076, rx: 0.0544, rz: 0.057, vOv: null },
      { y: pKnee.y - 0.034 * hRatio, x: pKnee.x, z: 0.0054, rx: 0.0536, rz: 0.0558, vOv: null },
      { y: pKnee.y - 0.07 * hRatio, x: pKnee.x, z: 0.0034, rx: 0.0528, rz: 0.0548, vOv: null },
      { y: pKnee.y * 0.5 + pAnkle.y * 0.5, x: pAnkle.x, z: -0.001, rx: 0.0512, rz: 0.0538, vOv: null },
      // Realistic 14oz denim lower-leg stacking/break ripples right above the rolled cuff
      { y: cuffTopY + 0.07 * hRatio, x: pAnkle.x, z: -0.0036, rx: 0.0502, rz: 0.0522, vOv: null },
      { y: cuffTopY + 0.04 * hRatio, x: pAnkle.x, z: -0.0044, rx: 0.0498, rz: 0.052, vOv: null },
      { y: cuffTopY + 0.017 * hRatio, x: pAnkle.x, z: -0.0048, rx: 0.0494, rz: 0.0516, vOv: null },
      // Right at the top lip of the cuff (outer radius 0.0484 > cuff inner tuck 0.0470)
      { y: cuffTopY + 0.001 * hRatio, x: pAnkle.x, z: -0.005, rx: 0.0484, rz: 0.0504, vOv: 0.024 },
      // Continues straight down INSIDE the rolled cuff (watertight overlap — zero slit!)
      { y: cuffTopY - 0.011 * hRatio, x: pAnkle.x, z: -0.005, rx: 0.0476, rz: 0.0496, vOv: 0.015 },
      { y: cuffBotY + 0.006 * hRatio, x: pAnkle.x, z: -0.005, rx: 0.0468, rz: 0.0488, vOv: 0.01 },
      { y: legBottomInsideY, x: pAnkle.x, z: -0.005, rx: 0.0444, rz: 0.0464, vOv: 0.008 },
      // Turns smoothly upward inside the leg opening as dark interior denim lining (outside sock rx=0.0375)
      { y: cuffBotY + 0.004 * hRatio, x: pAnkle.x, z: -0.005, rx: 0.0432, rz: 0.0452, vOv: 0.008 },
      { y: cuffTopY + 0.024 * hRatio, x: pAnkle.x, z: -0.005, rx: 0.04, rz: 0.0422, vOv: 0.008 },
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

    const kneeYNorm = pKnee.y / hRatio;
    legDefs.forEach((ld) => {
      const yNorm = ld.y / hRatio;
      const vCoord = ld.vOv !== null ? ld.vOv : yNormToPantsV(yNorm);
      const rx = ld.rx * wFactor;
      const rz = ld.rz * wFactor;
      const row: number[] = [];
      for (let i = 0; i < slotDefs.length; i++) {
        const sd = slotDefs[i];
        const cAdd =
          ld.vOv === null
            ? evaluatePantsLegFoldMod(sd.a, yNorm, kneeYNorm, cuffTopYNorm, side, wFactor)
            : 0;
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
