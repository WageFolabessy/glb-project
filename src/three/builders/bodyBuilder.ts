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

export interface ArmBoneIndices {
  shoulder: number;
  arm: number;
  foreArm: number;
  hand: number;
}

export interface HandGeometryResult {
  skinParts: THREE.BufferGeometry[];
  nailParts: THREE.BufferGeometry[];
}

export interface BodySkinGeometryResult {
  skinGeo: THREE.BufferGeometry | null;
  nailsGeo: THREE.BufferGeometry | null;
}

interface DigitSplineSample {
  t: number;             // true normalized arc parameter [0..1]
  center: THREE.Vector3;
  dir: THREE.Vector3;
  right: THREE.Vector3;  // width axis (thumb-to-pinky)
  dorsal: THREE.Vector3; // outward back-of-finger normal (nail faces this way)
  rx: number;            // half-width along right
  rz: number;            // half-thickness along dorsal
}

/**
 * Shared monotonic arm-to-wrist-to-hand skinning weights so shoulder, upper arm,
 * elbow, forearm, wrist, palm, fingers, and fingernails deform as one continuous
 * organic limb with zero wrist-seam shear or floating nails in any pose/animation.
 */
export function computeArmLimbWeights(
  x: number,
  y: number,
  z: number,
  pShoulder: THREE.Vector3,
  pElbow: THREE.Vector3,
  pWrist: THREE.Vector3,
  armDirUpper: THREE.Vector3,
  armDirLower: THREE.Vector3,
  armBones: ArmBoneIndices
): SkinWeightPair[] {
  const vx = x - pShoulder.x;
  const vy = y - pShoulder.y;
  const vz = z - pShoulder.z;
  const dFromSh = vx * armDirUpper.x + vy * armDirUpper.y + vz * armDirUpper.z;

  const ex = x - pElbow.x;
  const ey = y - pElbow.y;
  const ez = z - pElbow.z;
  const dFromElbow = ex * armDirLower.x + ey * armDirLower.y + ez * armDirLower.z;

  const wx = x - pWrist.x;
  const wy = y - pWrist.y;
  const wz = z - pWrist.z;
  const dFromWrist = wx * armDirLower.x + wy * armDirLower.y + wz * armDirLower.z;

  // Smooth shoulder-to-deltoid blend (matches sleeve weights cleanly)
  const tArmFromSh = smoothstep(-0.015, 0.065, dFromSh);
  const wSpine2 = (1 - tArmFromSh) * smoothstep(0.01, -0.03, dFromSh) * 0.2;
  const wShoulder = (1 - tArmFromSh) * 0.35;
  const wChain = Math.max(0, 1 - wSpine2 - wShoulder);

  // Smooth elbow flexion blend (Arm -> ForeArm)
  const tFore = smoothstep(-0.044, 0.044, dFromElbow);

  // Unified signed axial wrist transition (ForeArm -> Hand)
  const tHand = smoothstep(-0.024, 0.02, dFromWrist);

  const wArm = wChain * (1 - tFore);
  const wFore = wChain * tFore * (1 - tHand);
  const wHand = wChain * tFore * tHand;

  const pairs: SkinWeightPair[] = [];
  if (wSpine2 > 1e-4) pairs.push([BONE_IDX.Spine2, wSpine2]);
  if (wShoulder > 1e-4) pairs.push([armBones.shoulder, wShoulder]);
  if (wArm > 1e-4) pairs.push([armBones.arm, wArm]);
  if (wFore > 1e-4) pairs.push([armBones.foreArm, wFore]);
  if (wHand > 1e-4) pairs.push([armBones.hand, wHand]);
  return pairs.length > 0 ? pairs : [[armBones.hand, 1.0]];
}

/**
 * Evaluates an interpolated centerline point, orthonormal frame, and cross-section radii
 * along a multi-ring anatomical digit spline using TRUE arc parameter t (not array index!).
 */
function sampleDigitSpline(
  samples: ReadonlyArray<DigitSplineSample>,
  tNorm: number
): DigitSplineSample {
  const tClamped = clamp(tNorm, samples[0].t, samples[samples.length - 1].t);
  let i0 = 0;
  for (let i = 0; i < samples.length - 1; i++) {
    if (tClamped >= samples[i].t && tClamped <= samples[i + 1].t) {
      i0 = i;
      break;
    }
    i0 = i;
  }
  const a = samples[i0];
  const b = samples[Math.min(i0 + 1, samples.length - 1)];
  const span = Math.max(1e-6, b.t - a.t);
  const frac = clamp((tClamped - a.t) / span, 0, 1);

  const center = a.center.clone().lerp(b.center, frac);
  const dir = a.dir.clone().lerp(b.dir, frac).normalize();
  const dorsal = a.dorsal.clone().lerp(b.dorsal, frac).normalize();
  const right = a.right.clone().lerp(b.right, frac).normalize();
  right.addScaledVector(dir, -right.dot(dir)).normalize();
  dorsal.addScaledVector(dir, -dorsal.dot(dir)).addScaledVector(right, -dorsal.dot(right)).normalize();

  return {
    t: tClamped,
    center,
    dir,
    right,
    dorsal,
    rx: a.rx + (b.rx - a.rx) * frac,
    rz: a.rz + (b.rz - a.rz) * frac,
  };
}

/**
 * Evaluates the exact dorsal skin surface radius along `dorsal` for a digit cross-section
 * at spline parameter `t` and transverse angle cosine `cosP`. Shared by both the finger skin
 * loft and `buildSculptedFingernail` so every nail plate seats flush at the cuticle/lateral folds
 * while rising cleanly proud above the dorsal nail bed (zero skin submersion).
 */
function evalDigitDorsalSkinRadius(
  t: number,
  rz: number,
  cosP: number,
  isThumb: boolean,
  dorsalFlat: number
): number {
  const dorsalF = Math.max(0, cosP);
  const nailTStart = isThumb ? 0.67 : 0.755;
  const nailBedZone =
    smoothstep(nailTStart - 0.025, nailTStart + 0.035, t) * (1 - smoothstep(0.965, 0.992, t));
  const knuckleZone = !isThumb
    ? Math.exp(-Math.pow((t - 0.46) / 0.07, 2)) * 0.00055 +
      Math.exp(-Math.pow((t - 0.71) / 0.05, 2)) * 0.00038
    : Math.exp(-Math.pow((t - 0.56) / 0.07, 2)) * 0.0005;

  const radAdd =
    knuckleZone * Math.pow(dorsalF, 2.2) -
    nailBedZone * rz * (1 - dorsalFlat) * Math.pow(dorsalF, 1.5);
  return rz + radAdd;
}

/**
 * Builds a sculpted, double-curved 3D anatomical fingernail plate directly hugging the
 * dorsal surface of a digit's distal phalanx:
 * - Computes the exact underlying dorsal skin surface so the full curved rosy nail bed,
 *   lunula, and squoval ivory free edge sit proudly above the finger skin (never submerged)
 * - Proximal cuticle edge and outer lateral nail-fold rims tuck neatly into the skin grooves
 * - Explicitly verifies triangle winding against the digit's dorsal normal so 100% of vertices
 *   face outward on BOTH Left and Right hands and thumbs!
 */
function buildSculptedFingernail(
  samples: ReadonlyArray<DigitSplineSample>,
  tStart: number,
  tEnd: number,
  maxHalfAngle: number,
  nailThickness: number,
  dorsalFlatFactor: number,
  isThumb: boolean
): THREE.BufferGeometry {
  const segU = 8;
  const segV = 8;
  const stride = segU + 1;
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  // Sample dorsal plateau radius across mid-nail bed so the free edge projects smoothly straight
  // over the rounded fingertip pulp instead of drooping downward or poking out like a spike
  const bedPlateauT = tStart + (tEnd - tStart) * 0.48;
  const bedPlateauSample = sampleDigitSpline(samples, bedPlateauT);

  for (let iv = 0; iv <= segV; iv++) {
    const tv = iv / segV; // 0 = cuticle base, 1 = rounded free edge tip
    const tSpline = tStart + (tEnd - tStart) * tv;
    const s = sampleDigitSpline(samples, tSpline);

    // Authentic rounded squoval fingernail silhouette (broadly rounded at both cuticle and free edge)
    const baseRound = Math.pow(smoothstep(0.0, 0.22, tv), 0.68);
    const tipRound = Math.pow(
      Math.max(0.36, 1 - Math.pow(Math.max(0, (tv - 0.64) / 0.36), 2.3)),
      0.44
    );
    const widthEnvelope = (0.56 + 0.44 * baseRound) * tipRound;
    const halfAngle = maxHalfAngle * widthEnvelope;

    // Longitudinal dome: tucked flush under cuticle at tv=0, sleekly elevated across nail bed & tip
    const cuticleTuck = -0.0002 * Math.pow(1 - tv, 3.2);
    const riseIn = smoothstep(0.0, 0.16, tv);
    const tipTaper = 1.0 - 0.18 * smoothstep(0.8, 1.0, tv);
    const plateArch =
      nailThickness * (0.28 + 0.72 * riseIn) * (0.94 + 0.08 * Math.sin(tv * Math.PI)) * tipTaper;
    // Neat 0.22mm trimmed natural free edge hugging the fingertip curve (never protruding/spiky)
    const tipExtend = Math.pow(Math.max(0, (tv - 0.8) / 0.2), 1.5) * 0.00022;

    const radW = Math.max(s.rx, bedPlateauSample.rx * 0.88) * 0.96;

    for (let iu = 0; iu <= segU; iu++) {
      const tu = iu / segU;
      const su = tu * 2 - 1; // -1..+1 across width
      const phi = su * halfAngle;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);

      // Exact dorsal skin contour at this (t, phi), gently curving down over the rounded fingertip
      const skinR = evalDigitDorsalSkinRadius(tSpline, s.rz, cosP, isThumb, dorsalFlatFactor);
      const plateauR = evalDigitDorsalSkinRadius(
        bedPlateauT,
        bedPlateauSample.rz,
        cosP,
        isThumb,
        dorsalFlatFactor
      );
      const tipPlateauMul = 0.94 - 0.09 * smoothstep(0.76, 1.0, tv);
      const radD = Math.max(skinR, plateauR * tipPlateauMul);

      // Clearly proud across the central 85% of the nail plate; tuck smoothly into outer fold rim
      const edgeTuck = -0.00038 * Math.pow(Math.abs(su), 4.6);
      const lift = cuticleTuck + plateArch * (1 - 0.22 * su * su) + edgeTuck;

      const p = s.center
        .clone()
        .addScaledVector(s.right, sinP * radW)
        .addScaledVector(s.dorsal, cosP * radD + lift)
        .addScaledVector(s.dir, tipExtend);

      pos.push(p.x, p.y, p.z);
      uvs.push(tu, tv);
    }
  }

  // Verify triangle winding against the center sample's dorsal normal so BOTH hands & thumbs face outward
  const midSample = sampleDigitSpline(samples, (tStart + tEnd) * 0.5);
  const testIv = Math.floor(segV * 0.5);
  const testIu = Math.floor(segU * 0.5);
  const ta = testIv * stride + testIu;
  const tb = ta + 1;
  const tc = (testIv + 1) * stride + testIu;
  const va = new THREE.Vector3(pos[ta * 3], pos[ta * 3 + 1], pos[ta * 3 + 2]);
  const vb = new THREE.Vector3(pos[tb * 3], pos[tb * 3 + 1], pos[tb * 3 + 2]);
  const vc = new THREE.Vector3(pos[tc * 3], pos[tc * 3 + 1], pos[tc * 3 + 2]);
  const triN = new THREE.Vector3().subVectors(vb, va).cross(new THREE.Vector3().subVectors(vc, va));
  const flipWinding = triN.dot(midSample.dorsal) < 0;

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = (iv + 1) * stride + iu;
      const d = c + 1;
      if (flipWinding) {
        idx.push(a, d, b, a, c, d);
      } else {
        idx.push(a, b, d, a, d, c);
      }
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/**
 * Builds one anatomically articulated 3-phalanx digit (finger or thumb) plus its matching
 * curved 3D dorsal fingernail plate from a single coherent phalanx spline.
 */
function buildArticulatedDigitWithNail(opts: {
  basePos: THREE.Vector3;
  downDir: THREE.Vector3;
  radialDir: THREE.Vector3;
  dorsalDir: THREE.Vector3;
  totalLen: number;
  baseRx: number;
  baseRz: number;
  splayRad: number;
  curlMcp: number;
  curlPip: number;
  curlDip: number;
  axialRollRad: number;
  isThumb: boolean;
  radialSegs: number;
}): { skinGeo: THREE.BufferGeometry; nailGeo: THREE.BufferGeometry } {
  const {
    basePos,
    downDir,
    radialDir,
    dorsalDir,
    totalLen,
    baseRx,
    baseRz,
    splayRad,
    curlMcp,
    curlPip,
    curlDip,
    axialRollRad,
    isThumb,
    radialSegs,
  } = opts;

  // Build local digit start frame (apply natural finger splay + optional thumb oppositional axial roll)
  const dir0 = downDir
    .clone()
    .multiplyScalar(Math.cos(splayRad))
    .addScaledVector(radialDir, Math.sin(splayRad))
    .normalize();

  let right0 = radialDir.clone().addScaledVector(dir0, -radialDir.dot(dir0)).normalize();
  let dorsal0 = dorsalDir.clone().addScaledVector(dir0, -dorsalDir.dot(dir0)).normalize();
  dorsal0.addScaledVector(right0, -dorsal0.dot(right0)).normalize();

  if (Math.abs(axialRollRad) > 1e-4) {
    const qRoll = new THREE.Quaternion().setFromAxisAngle(dir0, axialRollRad);
    right0 = right0.clone().applyQuaternion(qRoll).normalize();
    dorsal0 = dorsal0.clone().applyQuaternion(qRoll).normalize();
  }

  // Normalized stations along the 3 phalanges (with dedicated cuticle & nail-bed rings)
  const stations = isThumb
    ? [0.0, 0.14, 0.28, 0.44, 0.56, 0.67, 0.77, 0.86, 0.93, 0.975, 1.0]
    : [0.0, 0.1, 0.25, 0.42, 0.5, 0.63, 0.72, 0.765, 0.84, 0.905, 0.955, 0.985, 1.0];

  // Integrate smooth cumulative flexion angle along MCP -> PIP -> DIP joints
  const samples: DigitSplineSample[] = [];
  const curPos = basePos.clone();
  let prevT = 0;

  for (let i = 0; i < stations.length; i++) {
    const t = stations[i];
    const dt = t - prevT;

    // Cumulative bend angle toward palmar (-dorsal0)
    const bend = isThumb
      ? curlMcp * smoothstep(0.05, 0.45, t) + curlPip * smoothstep(0.48, 0.82, t)
      : curlMcp * smoothstep(0.0, 0.22, t) +
        curlPip * smoothstep(0.36, 0.58, t) +
        curlDip * smoothstep(0.68, 0.86, t);

    const cosB = Math.cos(bend);
    const sinB = Math.sin(bend);
    const segDir = dir0.clone().multiplyScalar(cosB).addScaledVector(dorsal0, -sinB).normalize();
    const segDorsal = dorsal0.clone().multiplyScalar(cosB).addScaledVector(dir0, sinB).normalize();
    const segRight = right0.clone();

    if (i > 0) {
      const prevDir = samples[i - 1].dir;
      const midDir = prevDir.clone().add(segDir).normalize();
      curPos.addScaledVector(midDir, dt * totalLen);
    }

    // Anatomical cross-section profile: flared webbed root -> gentle joint nodes -> rounded fingertip pad
    let wScale: number;
    let dScale: number;
    if (isThumb) {
      const rootFlare = 1.0 + 0.42 * Math.pow(1 - smoothstep(0.0, 0.28, t), 1.8);
      const ipNode = 1.0 + 0.055 * Math.exp(-Math.pow((t - 0.56) / 0.08, 2));
      const padFull = 1.0 + 0.06 * Math.exp(-Math.pow((t - 0.82) / 0.1, 2));
      const taper = 1.0 - t * 0.2;
      const tipCap =
        t > 0.905
          ? Math.sqrt(Math.max(0.015, 1 - Math.pow((t - 0.905) / 0.095, 2.05)))
          : 1.0;
      wScale = rootFlare * ipNode * padFull * taper * tipCap;
      dScale = (0.94 + 0.34 * Math.pow(1 - smoothstep(0.0, 0.28, t), 1.8)) * ipNode * taper * tipCap;
    } else {
      // Buried root at t=0 tapers neatly inside the palm (zero exposed bottom cap!), then swells
      // smoothly at the MCP web exit (t=0.12) before tapering organically across the 3 phalanges
      const buriedPinch = 0.84 + 0.16 * smoothstep(0.0, 0.1, t);
      const webFlare = 1.0 + 0.18 * Math.exp(-Math.pow((t - 0.12) / 0.12, 2));
      const pipNode = 1.0 + 0.042 * Math.exp(-Math.pow((t - 0.49) / 0.06, 2));
      const dipNode = 1.0 + 0.03 * Math.exp(-Math.pow((t - 0.73) / 0.055, 2));
      const taper = 1.0 - t * 0.22;
      // Smooth hemi-ellipsoidal rounded fingertip (never a cone/spike)
      const tipCap =
        t > 0.905
          ? Math.sqrt(Math.max(0.018, 1 - Math.pow((t - 0.905) / 0.095, 2.1)))
          : 1.0;
      wScale = buriedPinch * webFlare * pipNode * dipNode * taper * tipCap;
      dScale =
        (0.84 + 0.16 * smoothstep(0.0, 0.12, t)) *
        (1.0 + 0.08 * Math.exp(-Math.pow((t - 0.13) / 0.12, 2))) *
        pipNode *
        dipNode *
        taper *
        tipCap;
    }

    samples.push({
      t,
      center: curPos.clone(),
      dir: segDir,
      right: segRight,
      dorsal: segDorsal,
      rx: Math.max(0.0008, baseRx * wScale),
      rz: Math.max(0.0007, baseRz * dScale),
    });
    prevT = t;
  }

  // Loft the organic digit skin with anatomical dorsal nail-bed recess & palmar fingertip pulp fullness
  const dorsalFlat = 0.86;
  const nailTStart = isThumb ? 0.68 : 0.76;
  const nailTEnd = isThumb ? 0.955 : 0.958;

  const loftRings = samples.map((s, idx) => {
    const t = stations[idx];
    const distalPulpZone = smoothstep(isThumb ? 0.65 : 0.74, isThumb ? 0.84 : 0.88, t);

    return {
      center: s.center,
      right: s.right,
      fwd: s.dorsal,
      rx: s.rx,
      rz: s.rz,
      shapeFn: (_theta: number, _v: number, _sinT: number, cosT: number) => {
        // localZ = -cosT * rz along fwd (dorsal): -cosT > 0 is DORSAL, -cosT < 0 is PALMAR
        const dorsalF = Math.max(0, -cosT);
        const palmarF = Math.max(0, cosT);
        let radAdd = 0;
        if (dorsalF > 0) {
          radAdd = evalDigitDorsalSkinRadius(t, s.rz, dorsalF, isThumb, dorsalFlat) - s.rz;
        }
        if (distalPulpZone > 0 && t < 0.985 && palmarF > 0) {
          radAdd += distalPulpZone * s.rz * 0.12 * Math.pow(palmarF, 1.6);
        }
        return { rxMul: 1, rzMul: 1, radialAdd: radAdd };
      },
    };
  });

  const skinGeo = createOrganicLoft(loftRings, radialSegs, { capBottom: true, capTop: true });

  // Build matching sculpted 3D dorsal fingernail plate spanning the full distal phalanx nail bed
  const nailGeo = buildSculptedFingernail(
    samples,
    nailTStart,
    nailTEnd,
    isThumb ? 0.84 : 0.8,
    isThumb ? 0.00105 : 0.0009,
    dorsalFlat,
    isThumb
  );

  return { skinGeo, nailGeo };
}

export function buildOrganicHandGeometry(
  pShoulder: THREE.Vector3,
  pElbow: THREE.Vector3,
  wristPos: THREE.Vector3,
  armDirUpper: THREE.Vector3,
  armDirLower: THREE.Vector3,
  side: number,
  hRatio: number,
  wFactor: number,
  armBones: ArmBoneIndices
): HandGeometryResult {
  const skinParts: THREE.BufferGeometry[] = [];
  const nailParts: THREE.BufferGeometry[] = [];

  const down = armDirLower.clone().normalize();
  const worldFwd = new THREE.Vector3(0, 0, 1);

  // dorsalDir points OUTWARD (back of hand, x * side > 0); palmarDir = -dorsalDir (inside of palm)
  const dorsalDir = new THREE.Vector3().crossVectors(worldFwd, down).normalize();
  if (dorsalDir.x * side < 0) dorsalDir.negate();

  // radialDir points FORWARD (+Z, thumb side); ulnarDir = -radialDir (-Z, pinky side)
  const radialDir = new THREE.Vector3().crossVectors(down, dorsalDir).normalize();
  if (radialDir.z < 0) radialDir.negate();

  // 1. Sculpted Anatomical Palm (seamlessly blends into wrist with zero rim seam, sculpted thenar/hypothenar pads,
  //    palmar hollow, sleek dorsal contour wrapping smoothly around the buried finger roots)
  const palmLen = 0.082 * hRatio;
  const palmDefs = [
    { t: -0.12, rx: 0.0222 * wFactor, rz: 0.0162 * wFactor, rShift: 0.0, slope: 0.0, thenar: 0.0, cup: 0.0, knuck: 0.0 },
    { t: 0.0, rx: 0.0252 * wFactor, rz: 0.0182 * wFactor, rShift: 0.0005, slope: 0.0, thenar: 0.12, cup: 0.0, knuck: 0.0 },
    { t: 0.16, rx: 0.0294 * wFactor, rz: 0.0172 * wFactor, rShift: 0.002, slope: 0.0012, thenar: 0.55, cup: 0.18, knuck: 0.0 },
    { t: 0.36, rx: 0.0338 * wFactor, rz: 0.0152 * wFactor, rShift: 0.0028, slope: 0.0026, thenar: 0.95, cup: 0.62, knuck: 0.0 },
    { t: 0.58, rx: 0.0352 * wFactor, rz: 0.0132 * wFactor, rShift: 0.0018, slope: 0.0044, thenar: 0.55, cup: 0.95, knuck: 0.18 },
    { t: 0.76, rx: 0.0342 * wFactor, rz: 0.0112 * wFactor, rShift: 0.0008, slope: 0.0064, thenar: 0.14, cup: 0.52, knuck: 0.62 },
    { t: 0.87, rx: 0.0318 * wFactor, rz: 0.0094 * wFactor, rShift: 0.0004, slope: 0.008, thenar: 0.0, cup: 0.12, knuck: 1.0 },
    { t: 0.94, rx: 0.0278 * wFactor, rz: 0.0074 * wFactor, rShift: 0.0002, slope: 0.0084, thenar: 0.0, cup: 0.0, knuck: 0.35 },
    { t: 0.975, rx: 0.021 * wFactor, rz: 0.0046 * wFactor, rShift: 0.0002, slope: 0.0084, thenar: 0.0, cup: 0.0, knuck: 0.0 },
  ];

  // Tilt the distal palm rings naturally along the anatomical diagonal MCP knuckle arch
  const palmRings = palmDefs.map((pd) => {
    const tiltRad = pd.slope * 2.65; // radial/index side extends further than ulnar/pinky side
    const tiltedRight = radialDir
      .clone()
      .multiplyScalar(Math.cos(tiltRad))
      .addScaledVector(down, Math.sin(tiltRad))
      .normalize();
    return {
      center: wristPos
        .clone()
        .addScaledVector(down, pd.t * palmLen)
        .addScaledVector(radialDir, pd.rShift * wFactor),
      right: tiltedRight,
      fwd: dorsalDir,
      rx: pd.rx,
      rz: pd.rz,
      shapeFn: (_theta: number, _v: number, sinT: number, cosT: number) => {
        const radialF = -sinT;
        const dorsalF = -cosT;
        const palmarF = Math.max(0, -dorsalF);
        const dorsalPos = Math.max(0, dorsalF);

        let add = 0;
        if (pd.thenar > 0 && palmarF > 0.05 && radialF > -0.1) {
          const tPatch = Math.exp(-Math.pow((radialF - 0.58) / 0.42, 2)) * Math.pow(palmarF, 1.3);
          add += pd.thenar * 0.0052 * wFactor * tPatch;
        }
        if (pd.thenar > 0 && palmarF > 0.05 && radialF < 0.05) {
          const hPatch = Math.exp(-Math.pow((radialF + 0.66) / 0.36, 2)) * Math.pow(palmarF, 1.4);
          add += pd.thenar * 0.0024 * wFactor * hPatch;
        }
        if (pd.cup > 0 && palmarF > 0.2) {
          const cPatch = Math.exp(-Math.pow(radialF / 0.42, 2)) * Math.pow(palmarF, 1.8);
          add -= pd.cup * 0.002 * wFactor * cPatch;
        }
        if (dorsalPos > 0.25) {
          add += 0.0006 * wFactor * Math.pow(dorsalPos, 1.6);
          if (pd.knuck > 0) {
            const kWave = Math.pow(0.5 + 0.5 * Math.cos(radialF * Math.PI * 4.0), 1.8);
            add += pd.knuck * 0.0009 * wFactor * kWave * Math.pow(dorsalPos, 2.0);
          }
        }
        return { rxMul: 1, rzMul: 1, radialAdd: add };
      },
    };
  });
  skinParts.push(createOrganicLoft(palmRings, 24, { capBottom: true, capTop: true }));

  // 2. Four Articulated 3-Phalanx Fingers (Index, Middle, Ring, Pinky) + 4 Curved Fingernails
  //    Natural relaxed resting cascade (progressive soft curl from index -> pinky, gentle splay)
  //    so hands look supple and lifelike across idle, walk, sit, talk, and wave poses without stiffness.
  //    Roots begin strictly INSIDE the palm (baseT = 0.70..0.81) so bottom caps stay 100% hidden.
  const fingerSpecs = [
    {
      name: 'index',
      zOff: 0.0222,
      baseT: 0.78,
      dorsalShift: 0.0,
      len: 0.086,
      rx: 0.0082,
      rz: 0.0077,
      splay: 0.015,
      curlMcp: 0.22,
      curlPip: 0.38,
      curlDip: 0.24,
      roll: -0.04 * side,
    },
    {
      name: 'middle',
      zOff: 0.0074,
      baseT: 0.805,
      dorsalShift: 0.0002,
      len: 0.094,
      rx: 0.0085,
      rz: 0.0079,
      splay: 0.002,
      curlMcp: 0.27,
      curlPip: 0.48,
      curlDip: 0.28,
      roll: 0.0,
    },
    {
      name: 'ring',
      zOff: -0.0074,
      baseT: 0.765,
      dorsalShift: 0.0,
      len: 0.087,
      rx: 0.008,
      rz: 0.0075,
      splay: -0.012,
      curlMcp: 0.34,
      curlPip: 0.56,
      curlDip: 0.32,
      roll: 0.04 * side,
    },
    {
      name: 'pinky',
      zOff: -0.0208,
      baseT: 0.705,
      dorsalShift: -0.0005,
      len: 0.071,
      rx: 0.0071,
      rz: 0.0067,
      splay: -0.026,
      curlMcp: 0.4,
      curlPip: 0.64,
      curlDip: 0.36,
      roll: 0.08 * side,
    },
  ];

  for (const fs of fingerSpecs) {
    const basePos = wristPos
      .clone()
      .addScaledVector(down, palmLen * fs.baseT)
      .addScaledVector(radialDir, fs.zOff * wFactor)
      .addScaledVector(dorsalDir, fs.dorsalShift * wFactor);

    const { skinGeo, nailGeo } = buildArticulatedDigitWithNail({
      basePos,
      downDir: down,
      radialDir,
      dorsalDir,
      totalLen: fs.len * hRatio,
      baseRx: fs.rx * wFactor,
      baseRz: fs.rz * wFactor,
      splayRad: fs.splay,
      curlMcp: fs.curlMcp,
      curlPip: fs.curlPip,
      curlDip: fs.curlDip,
      axialRollRad: fs.roll,
      isThumb: false,
      radialSegs: 14,
    });
    skinParts.push(skinGeo);
    nailParts.push(nailGeo);
  }

  // 3. Anatomical Opposable Thumb (integrated into radial thenar pad with relaxed palmar opposition)
  //    Thumb faces softly forward/inward toward index finger; thumbnail faces outward/anteriorly!
  const thumbBase = wristPos
    .clone()
    .addScaledVector(down, palmLen * 0.22)
    .addScaledVector(radialDir, 0.0195 * wFactor)
    .addScaledVector(dorsalDir, -0.0056 * wFactor);

  // Relaxed thumb axis projects downward + gently forward (+0.45) + softly palmar (-0.22)
  const thumbDownDir = down
    .clone()
    .multiplyScalar(0.86)
    .addScaledVector(radialDir, 0.45)
    .addScaledVector(dorsalDir, -0.22)
    .normalize();

  // Compute thumb's initial dorsal normal (rotated ~36deg toward radial/front so thumbnail faces naturally)
  const thumbDorsalBase = dorsalDir
    .clone()
    .multiplyScalar(0.76)
    .addScaledVector(radialDir, 0.65)
    .normalize();
  thumbDorsalBase.addScaledVector(thumbDownDir, -thumbDorsalBase.dot(thumbDownDir)).normalize();
  const thumbRightBase = new THREE.Vector3().crossVectors(thumbDownDir, thumbDorsalBase).normalize();
  // Ensure consistent radial orientation
  if (thumbRightBase.dot(dorsalDir) * -1 < 0 && thumbRightBase.dot(radialDir) < 0) {
    thumbRightBase.negate();
  }

  const thumbBuilt = buildArticulatedDigitWithNail({
    basePos: thumbBase,
    downDir: thumbDownDir,
    radialDir: thumbRightBase,
    dorsalDir: thumbDorsalBase,
    totalLen: 0.068 * hRatio,
    baseRx: 0.0094 * wFactor,
    baseRz: 0.0086 * wFactor,
    splayRad: 0.0,
    curlMcp: 0.22,
    curlPip: 0.28,
    curlDip: 0.0,
    axialRollRad: 0.0,
    isThumb: true,
    radialSegs: 14,
  });
  skinParts.push(thumbBuilt.skinGeo);
  nailParts.push(thumbBuilt.nailGeo);

  // Attach unified wrist-to-hand skinning weights identically to all hand skin & nail geometries
  const weightFn = (x: number, y: number, z: number) =>
    computeArmLimbWeights(x, y, z, pShoulder, pElbow, wristPos, armDirUpper, armDirLower, armBones);

  for (const g of skinParts) attachSkinWeights(g, weightFn);
  for (const g of nailParts) attachSkinWeights(g, weightFn);

  return { skinParts, nailParts };
}

/**
 * Builds an anatomically sculpted 3D human ear (helix rim, scapha groove, antihelix ridge,
 * deeply recessed concha bowl, anterior tragus flap, and softly tapered earlobe) so the side
 * and 3/4 views read cleanly as human anatomy instead of a smooth primitive sphere.
 */
export function createSculptedEarGeometry(
  side: number,
  headCenter: THREE.Vector3,
  headSlimFactor: number
): THREE.BufferGeometry {
  const earGeo = new THREE.SphereGeometry(1, 28, 22);
  const pos = earGeo.attributes.position;

  const baseRx = 0.0068;
  const baseRy = 0.0252;
  const baseRz = 0.0142;

  for (let i = 0; i < pos.count; i++) {
    const ux = pos.getX(i); // +side = outward/lateral visible face, -side = medial/back facing skull
    const uy = pos.getY(i); // +1 = top helix apex, -1 = bottom earlobe
    const uz = pos.getZ(i); // +1 = front (near cheek/tragus), -1 = rear posterior helix edge

    const lat = ux * side; // > 0 on lateral visible face

    // Organic outer ear silhouette: fuller rounded upper helix, gently tapered lower earlobe
    const upperFullness = 1.0 + 0.16 * smoothstep(-0.28, 0.56, uy) - 0.24 * smoothstep(-0.22, -0.94, uy);
    // Subtle posterior sweep on top helix, straighter anterior attachment
    const postSweepZ = smoothstep(-0.2, 0.85, uy) * -0.0022;
    // Slight inward taper at the very bottom earlobe attachment
    const lobeTaperZ = smoothstep(-0.4, -0.95, uy) * 0.0018;

    let ex = ux * baseRx;
    const ey = uy * baseRy;
    let ez = uz * baseRz * upperFullness + postSweepZ + lobeTaperZ;

    if (lat > 0.05) {
      const latMask = smoothstep(0.05, 0.45, lat);
      // Radial distance from concha-centered ear axis in (uz, uy) plane
      const rRim = Math.hypot((uz + 0.06) / 0.88, (uy - 0.04) / 0.92);

      // 1. Rolled outer helix rim curving over top and back margin
      const helixArc = clamp(smoothstep(-0.62, -0.18, uy) + smoothstep(0.28, -0.22, uz), 0, 1);
      const helixRim = Math.exp(-Math.pow((rRim - 0.84) / 0.17, 2)) * helixArc;

      // 2. Scaphoid fossa (recessed groove tucked inside helix)
      const scapha =
        Math.exp(-Math.pow((rRim - 0.65) / 0.13, 2)) *
        smoothstep(-0.34, 0.1, uy) *
        smoothstep(0.24, -0.15, uz);

      // 3. Antihelix inner Y-cartilage ridge
      const antihelix =
        Math.exp(-Math.pow((rRim - 0.47) / 0.14, 2)) *
        smoothstep(-0.42, 0.02, uy) *
        smoothstep(0.72, 0.34, uy) *
        smoothstep(0.32, -0.08, uz);

      // 4. Deep recessed concha bowl & ear canal cavity (creates unmistakable 3D shadow in side view)
      const concha = Math.exp(-((uz - 0.12) ** 2 / 0.15 + (uy + 0.05) ** 2 / 0.21));

      // 5. Crisp anterior tragus flap guarding the front of the ear canal
      const tragus = Math.exp(-((uz - 0.64) ** 2 / 0.075 + (uy + 0.09) ** 2 / 0.065));

      // 6. Soft fleshy earlobe cushion at bottom
      const lobule = Math.exp(-((uz - 0.04) ** 2 / 0.24 + (uy + 0.78) ** 2 / 0.09));

      const relief =
        helixRim * 0.0033 -
        scapha * 0.0019 +
        antihelix * 0.0022 -
        concha * 0.0036 +
        tragus * 0.0027 +
        lobule * 0.0013;

      ex += side * relief * latMask;
      // Gently curl the tragus slightly posteriorly over the concha
      ez -= tragus * 0.0012 * latMask;
    } else if (lat < -0.05) {
      // Gently thin/cup the posterior (medial) back of the ear so it doesn't look bulbous from behind
      const medMask = smoothstep(-0.05, -0.55, lat);
      const backCup = Math.exp(-((uz + 0.05) ** 2 / 0.35 + (uy - 0.02) ** 2 / 0.45));
      ex += side * backCup * 0.0018 * medMask;
    }

    pos.setXYZ(i, ex, ey, ez);
  }

  earGeo.computeVertexNormals();
  // Natural anatomical ear orientation: tilted slightly back (~10deg), flared naturally out (~18deg)
  earGeo.rotateX(-0.17);
  earGeo.rotateY(side * -0.32);
  earGeo.rotateZ(side * -0.08);
  earGeo.translate(
    headCenter.x + side * 0.0744 * (0.95 + 0.05 * headSlimFactor),
    headCenter.y - 0.0115,
    headCenter.z - 0.01
  );
  return earGeo;
}

export function buildMergedBodySkinGeometry(
  rig: HumanoidSkeletonResult,
  headCenter: THREE.Vector3,
  hRatio: number,
  wFactor: number,
  headSlimFactor: number,
  hasJacket: boolean
): BodySkinGeometryResult {
  const skinParts: THREE.BufferGeometry[] = [];
  const nailParts: THREE.BufferGeometry[] = [];
  const bones = rig.boneDefs;

  // 1. Neck & Upper Chest/Trapezius Skin Base (natural slight forward-to-cranial inclination so
  //    chin and jawline project crisply ahead of the throat in side profile, tucked inside shirt!)
  const neckRings = [
    { y: 1.32 * hRatio, rx: 0.132 * wFactor, rz: 0.08 * wFactor, zOff: 0.001 },
    { y: 1.375 * hRatio, rx: 0.102 * wFactor, rz: 0.068 * wFactor, zOff: 0.0 },
    { y: 1.406 * hRatio, rx: 0.063 * wFactor, rz: 0.052 * wFactor, zOff: -0.003 },
    { y: 1.438 * hRatio, rx: 0.048 * wFactor, rz: 0.045 * wFactor, zOff: -0.007 },
    { y: 1.478 * hRatio, rx: 0.0455 * wFactor, rz: 0.0425 * wFactor, zOff: -0.011 },
    { y: 1.518 * hRatio, rx: 0.047 * wFactor, rz: 0.043 * wFactor, zOff: -0.013 },
  ].map((r, idx) => ({
    center: new THREE.Vector3(0, r.y, r.zOff),
    rx: r.rx,
    rz: r.rz,
    shapeFn: (_theta: number, _v: number, sinT: number, cosT: number) => {
      let add = 0;
      // Subtle masculine laryngeal prominence (Adam's apple) at mid-anterior neck
      if (idx === 3 && -cosT > 0.72) add += 0.0026 * Math.pow(-cosT, 6);
      // Subtle sternocleidomastoid (SCM) diagonal V-tendons framing the suprasternal notch
      if ((idx === 2 || idx === 3) && -cosT > 0.25) {
        const scm = Math.exp(-Math.pow((Math.abs(sinT) - 0.56) / 0.24, 2)) * Math.max(0, -cosT);
        add += 0.0018 * scm;
      }
      if (idx === 1 && -cosT > 0.3) add += 0.0035 * Math.sin(Math.abs(sinT) * Math.PI);
      return { rxMul: 1, rzMul: 1, radialAdd: add };
    },
  }));
  const neckMeshGeo = createOrganicLoft(neckRings, 32);
  // Zone A (u: 0.00..0.48): dedicated anatomical neck & throat contact-shadow UV zone
  remapUVsToRect(neckMeshGeo, 0.0, 0.48, 0.0, 1.0);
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
  skinParts.push(neckMeshGeo);

  // 2. Anatomically Sculpted 3D Human Ears (mapped to Zone B clean skin)
  [-1, 1].forEach((side) => {
    const earGeo = createSculptedEarGeometry(side, headCenter, headSlimFactor);
    remapUVsToRect(earGeo, 0.52, 0.98, 0.02, 0.98);
    attachSkinWeights(earGeo, () => [[BONE_IDX.Head, 1.0]]);
    skinParts.push(earGeo);
  });

  // 3. Left & Right Anatomical Arms, Wrists, Sculpted Hands & 10 Curved Fingernails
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
    const fwdVec = new THREE.Vector3(0, 0, 1);

    const makeOutAxis = (dir: THREE.Vector3) => {
      const ax = new THREE.Vector3().crossVectors(fwdVec, dir).normalize();
      if (ax.x * side < 0) ax.negate();
      return ax;
    };

    const weightFn = (x: number, y: number, z: number) =>
      computeArmLimbWeights(x, y, z, pShoulder, pElbow, pWrist, armDirUpper, armDirLower, armBones);

    if (!hasJacket) {
      // Sculpted bare arm starting cleanly INSIDE the T-shirt sleeve (t = 0.16..1.04) so zero skin
      // ever pokes through the top of the T-shirt shoulder cap across any pose or animation!
      const armSpecs = [
        {
          p: pShoulder.clone().lerp(pElbow, 0.16),
          rx: 0.0365 * wFactor,
          rz: 0.0365 * wFactor,
          dir: armDirUpper,
          delt: 0.0,
          bicep: 0.2,
          elbow: 0.0,
          foreBelly: 0.0,
          styloid: 0.0,
        },
        {
          p: pShoulder.clone().lerp(pElbow, 0.34),
          rx: 0.0378 * wFactor,
          rz: 0.038 * wFactor,
          dir: armDirUpper,
          delt: 0.0,
          bicep: 0.72,
          elbow: 0.0,
          foreBelly: 0.0,
          styloid: 0.0,
        },
        {
          p: pShoulder.clone().lerp(pElbow, 0.52),
          rx: 0.0375 * wFactor,
          rz: 0.0384 * wFactor,
          dir: armDirUpper,
          delt: 0.0,
          bicep: 1.0,
          elbow: 0.0,
          foreBelly: 0.0,
          styloid: 0.0,
        },
        {
          p: pShoulder.clone().lerp(pElbow, 0.74),
          rx: 0.0358 * wFactor,
          rz: 0.0365 * wFactor,
          dir: armDirUpper,
          delt: 0.0,
          bicep: 0.45,
          elbow: 0.2,
          foreBelly: 0.0,
          styloid: 0.0,
        },
        {
          p: pShoulder.clone().lerp(pElbow, 0.91),
          rx: 0.0345 * wFactor,
          rz: 0.035 * wFactor,
          dir: armDirUpper.clone().lerp(armDirLower, 0.25).normalize(),
          delt: 0.0,
          bicep: 0.0,
          elbow: 0.65,
          foreBelly: 0.0,
          styloid: 0.0,
        },
        {
          p: pElbow,
          rx: 0.0338 * wFactor,
          rz: 0.035 * wFactor,
          dir: armDirUpper.clone().add(armDirLower).normalize(),
          delt: 0.0,
          bicep: 0.0,
          elbow: 1.0,
          foreBelly: 0.15,
          styloid: 0.0,
        },
        {
          p: pElbow.clone().lerp(pWrist, 0.16),
          rx: 0.0352 * wFactor,
          rz: 0.0384 * wFactor,
          dir: armDirLower,
          delt: 0.0,
          bicep: 0.0,
          elbow: 0.25,
          foreBelly: 1.0,
          styloid: 0.0,
        },
        {
          p: pElbow.clone().lerp(pWrist, 0.36),
          rx: 0.0332 * wFactor,
          rz: 0.0368 * wFactor,
          dir: armDirLower,
          delt: 0.0,
          bicep: 0.0,
          elbow: 0.0,
          foreBelly: 0.75,
          styloid: 0.0,
        },
        {
          p: pElbow.clone().lerp(pWrist, 0.6),
          rx: 0.0268 * wFactor,
          rz: 0.0312 * wFactor,
          dir: armDirLower,
          delt: 0.0,
          bicep: 0.0,
          elbow: 0.0,
          foreBelly: 0.18,
          styloid: 0.0,
        },
        {
          p: pElbow.clone().lerp(pWrist, 0.82),
          rx: 0.0212 * wFactor,
          rz: 0.027 * wFactor,
          dir: armDirLower,
          delt: 0.0,
          bicep: 0.0,
          elbow: 0.0,
          foreBelly: 0.0,
          styloid: 0.45,
        },
        {
          p: pElbow.clone().lerp(pWrist, 0.96),
          rx: 0.0182 * wFactor,
          rz: 0.0252 * wFactor,
          dir: armDirLower,
          delt: 0.0,
          bicep: 0.0,
          elbow: 0.0,
          foreBelly: 0.0,
          styloid: 1.0,
        },
        // Tucked smoothly inside the carpal heel of the palm (zero exposed wrist rim seam!)
        {
          p: pWrist.clone().addScaledVector(armDirLower, 0.01 * hRatio),
          rx: 0.0158 * wFactor,
          rz: 0.0226 * wFactor,
          dir: armDirLower,
          delt: 0.0,
          bicep: 0.0,
          elbow: 0.0,
          foreBelly: 0.0,
          styloid: 0.0,
        },
      ];

      const armRings = armSpecs.map((item) => {
        const outAxis = makeOutAxis(item.dir);
        return {
          center: item.p,
          right: outAxis,
          fwd: fwdVec,
          rx: item.rx,
          rz: item.rz,
          shapeFn: (_theta: number, _v: number, sinT: number, cosT: number) => {
            // lat = -sinT (+1 = outer lateral/dorsal), ant = -cosT (+1 = anterior/front, -1 = posterior/back)
            const lat = -sinT;
            const ant = -cosT;
            let add = 0;
            if (item.delt > 0 && lat > 0) {
              add += item.delt * 0.0026 * wFactor * Math.pow(lat, 1.5);
            }
            if (item.bicep > 0) {
              add += item.bicep * 0.0022 * wFactor * Math.pow(Math.max(0, ant), 1.8);
              add += item.bicep * 0.0018 * wFactor * Math.pow(Math.max(0, -ant), 1.8);
            }
            if (item.elbow > 0) {
              // Subtle bony posterior olecranon & soft anterior cubital fold
              add += item.elbow * 0.0022 * wFactor * Math.pow(Math.max(0, -ant), 3.0);
              add -= item.elbow * 0.0014 * wFactor * Math.pow(Math.max(0, ant), 2.2);
            }
            if (item.foreBelly > 0) {
              // Brachioradialis anterior-lateral ridge
              const br = Math.max(0, ant * 0.8 + lat * 0.6);
              add += item.foreBelly * 0.0022 * wFactor * Math.pow(br, 1.8);
            }
            if (item.styloid > 0) {
              // Subtle ulnar styloid knob on dorsal-ulnar (posterior-lateral) wrist
              const ul = Math.max(0, -ant) * Math.max(0, lat);
              add += item.styloid * 0.0014 * wFactor * Math.pow(ul, 1.4);
            }
            return { rxMul: 1, rzMul: 1, radialAdd: add };
          },
        };
      });

      const armSkinGeo = createOrganicLoft(armRings, 24, { capBottom: true });
      remapUVsToRect(armSkinGeo, 0.52, 0.98, 0.02, 0.98);
      attachSkinWeights(armSkinGeo, weightFn);
      skinParts.push(armSkinGeo);
    } else {
      // Seamless wrist extending cleanly out of the jacket sleeve cuff into the palm heel
      const outAxis = makeOutAxis(armDirLower);
      const wristRings = [
        { center: pElbow.clone().lerp(pWrist, 0.72), rx: 0.0238 * wFactor, rz: 0.0285 * wFactor },
        { center: pElbow.clone().lerp(pWrist, 0.86), rx: 0.0204 * wFactor, rz: 0.0262 * wFactor },
        { center: pElbow.clone().lerp(pWrist, 0.96), rx: 0.0182 * wFactor, rz: 0.0252 * wFactor },
        { center: pWrist.clone().addScaledVector(armDirLower, 0.01 * hRatio), rx: 0.0158 * wFactor, rz: 0.0226 * wFactor },
      ].map((r) => ({
        center: r.center,
        right: outAxis,
        fwd: fwdVec,
        rx: r.rx,
        rz: r.rz,
      }));
      const wristGeo = createOrganicLoft(wristRings, 20);
      remapUVsToRect(wristGeo, 0.52, 0.98, 0.02, 0.98);
      attachSkinWeights(wristGeo, weightFn);
      skinParts.push(wristGeo);
    }

    const handResult = buildOrganicHandGeometry(
      pShoulder,
      pElbow,
      pWrist,
      armDirUpper,
      armDirLower,
      side,
      hRatio,
      wFactor,
      armBones
    );
    handResult.skinParts.forEach((part) => remapUVsToRect(part, 0.52, 0.98, 0.02, 0.98));
    skinParts.push(...handResult.skinParts);
    nailParts.push(...handResult.nailParts);
  });

  return {
    skinGeo: mergeSkinnedGeometries(skinParts),
    nailsGeo: mergeSkinnedGeometries(nailParts),
  };
}

export function buildMergedInnerShirtGeometry(
  rig: HumanoidSkeletonResult,
  hRatio: number,
  wFactor: number,
  hasJacket: boolean
): THREE.BufferGeometry | null {
  const parts: THREE.BufferGeometry[] = [];
  const bones = rig.boneDefs;

  // Natural anatomical trapezius-to-acromion shoulder line (eliminates boxy shelf at shoulder cap)
  const torsoProfile = [
    { y: 0.922, rx: 0.129, rz: 0.078, zOff: -0.001, drape: 0.0, rearEase: 0.0, quadEase: 0.0 },
    { y: 0.916, rx: 0.144, rz: 0.09, zOff: -0.001, drape: 0.0016, rearEase: 0.004, quadEase: 0.0045 },
    { y: 0.952, rx: 0.14, rz: 0.088, zOff: -0.0005, drape: 0.0012, rearEase: 0.003, quadEase: 0.003 },
    { y: 0.99, rx: 0.136, rz: 0.086, zOff: 0.0005, drape: 0.0008, rearEase: 0.0015, quadEase: 0.0015 },
    { y: 1.035, rx: 0.134, rz: 0.086, zOff: 0.001, drape: 0.0006, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.11, rx: 0.139, rz: 0.09, zOff: 0.0015, drape: 0.0, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.19, rx: 0.151, rz: 0.097, zOff: 0.002, drape: 0.0, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.265, rx: 0.16, rz: 0.098, zOff: 0.002, drape: 0.0, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.326, rx: 0.156, rz: 0.093, zOff: 0.002, drape: 0.0, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.356, rx: 0.15, rz: 0.087, zOff: 0.002, drape: 0.0, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.377, rx: 0.132, rz: 0.079, zOff: 0.002, drape: 0.0, rearEase: 0.0, quadEase: 0.0 },
    { y: 1.394, rx: 0.102, rz: 0.068, zOff: 0.002, drape: 0.0, rearEase: 0.0, quadEase: 0.0 },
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

      // Flush continuous shoulder-to-sleeve cap whose top silhouette matches the sloping torso
      // shoulder curve cleanly across both relaxed and raised-arm poses (zero step or ridge)
      const sleeveSpecs: Array<{
        p: THREE.Vector3;
        d: THREE.Vector3;
        rx: number;
        rz: number;
        w: SkinWeightPair[];
      }> = [
        {
          p: new THREE.Vector3(side * 0.114 * wFactor, 1.344 * hRatio, -0.001),
          d: new THREE.Vector3(side * 0.93, -0.37, 0).normalize(),
          rx: 0.042 * wFactor,
          rz: 0.05 * wFactor,
          w: [
            [BONE_IDX.Spine2, 0.68],
            [shIdx, 0.32],
          ],
        },
        {
          p: new THREE.Vector3(side * 0.14 * wFactor, 1.341 * hRatio, -0.002),
          d: new THREE.Vector3(side * 0.84, -0.54, 0).normalize(),
          rx: 0.0445 * wFactor,
          rz: 0.051 * wFactor,
          w: [
            [BONE_IDX.Spine2, 0.38],
            [shIdx, 0.44],
            [armIdx, 0.18],
          ],
        },
        {
          p: new THREE.Vector3(side * 0.162 * wFactor, 1.336 * hRatio, -0.003),
          d: new THREE.Vector3(side * 0.72, -0.69, 0).normalize(),
          rx: 0.046 * wFactor,
          rz: 0.049 * wFactor,
          w: [
            [BONE_IDX.Spine2, 0.12],
            [shIdx, 0.38],
            [armIdx, 0.5],
          ],
        },
        {
          p: pShoulder.clone().lerp(pElbow, 0.09),
          d: new THREE.Vector3(side * 0.58, -0.81, 0).normalize(),
          rx: 0.0465 * wFactor,
          rz: 0.047 * wFactor,
          w: [
            [shIdx, 0.18],
            [armIdx, 0.82],
          ],
        },
        {
          p: pShoulder.clone().lerp(pElbow, 0.22),
          d: dirUp,
          rx: 0.0462 * wFactor,
          rz: 0.0455 * wFactor,
          w: [
            [shIdx, 0.05],
            [armIdx, 0.95],
          ],
        },
        {
          p: pShoulder.clone().lerp(pElbow, 0.38),
          d: dirUp,
          rx: 0.0458 * wFactor,
          rz: 0.0445 * wFactor,
          w: [[armIdx, 1.0]],
        },
        {
          p: pShoulder.clone().lerp(pElbow, 0.51),
          d: dirUp,
          rx: 0.0452 * wFactor,
          rz: 0.044 * wFactor,
          w: [[armIdx, 1.0]],
        },
        {
          p: pShoulder.clone().lerp(pElbow, 0.528),
          d: dirUp,
          rx: 0.0446 * wFactor,
          rz: 0.0434 * wFactor,
          w: [[armIdx, 1.0]],
        },
        {
          p: pShoulder.clone().lerp(pElbow, 0.534),
          d: dirUp,
          rx: 0.0426 * wFactor,
          rz: 0.0414 * wFactor,
          w: [[armIdx, 1.0]],
        },
        {
          p: pShoulder.clone().lerp(pElbow, 0.524),
          d: dirUp,
          rx: 0.036 * wFactor,
          rz: 0.0355 * wFactor,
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
