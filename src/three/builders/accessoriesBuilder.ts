import * as THREE from 'three';
import { BONE_IDX } from '../../types/avatar';
import { smoothstep } from '../../utils/math';
import {
  attachSkinWeights,
  createOrganicLoft,
  mergeSkinnedGeometries,
  remapUVsToRect,
  type SkinWeightPair,
} from '../geometryUtils';
import { computeTorsoWeights, type HumanoidSkeletonResult } from '../skeleton';

export interface ShoesGeometryResult {
  upperGeo: THREE.BufferGeometry | null;
  soleGeo: THREE.BufferGeometry | null;
  laceGeo: THREE.BufferGeometry | null;
  sockGeo: THREE.BufferGeometry | null;
  hardwareParts: THREE.BufferGeometry[];
}

export interface NecklaceGeometryResult {
  chainMetalParts: THREE.BufferGeometry[];
  silencerGeo: THREE.BufferGeometry | null;
  photoFaceGeo: THREE.BufferGeometry | null;
  textFaceGeo: THREE.BufferGeometry | null;
}

export interface ShoeUpperRingSpec {
  y: number;
  rx: number;
  rz: number;
  z: number;
  v: number;
}

export interface ShoeSurfaceSample {
  point: THREE.Vector3;
  normal: THREE.Vector3;
}

/**
 * Shared anatomical Chuck 70 sneaker last contour so outsole, foxing tape,
 * diamond toe bumper, glossy toe cap, and canvas upper align to the millimeter.
 * side = +1 for Left foot (+x), side = -1 for Right foot (-x).
 */
export function evaluateChuck70LastShape(
  sinT: number,
  cosT: number,
  side: number,
  vBlend = 0
): { rxMul: number; rzMul: number; radialAdd: number } {
  const front = Math.max(0, -cosT);
  const heel = Math.max(0, cosT);
  const midfoot = Math.exp(-Math.pow((cosT - 0.1) / 0.44, 2));
  const isMedial = Math.max(0, sinT * side);
  const isLateral = Math.max(0, -sinT * side);

  // Tapered heel cup, subtle inward medial arch waist, and sleek Chuck 70 almond toe
  const soleInfluence = 1 - smoothstep(0.32, 0.85, vBlend);
  const heelTaper = 1.0 - heel * (0.19 * soleInfluence + 0.08 * (1 - soleInfluence));
  const almondToe = 1.0 - Math.pow(front, 2.35) * (0.085 * soleInfluence + 0.03 * (1 - soleInfluence));
  const archWaist = 1.0 - midfoot * soleInfluence * (isMedial * 0.085 + isLateral * 0.025);

  return {
    rxMul: heelTaper * almondToe * archWaist,
    rzMul: 1.0,
    radialAdd: 0,
  };
}

export function getShoeUpperRingSpecs(wFactor: number): ShoeUpperRingSpec[] {
  return [
    { y: 0.0245, rx: 0.0402, rz: 0.1152, z: 0.058, v: 0.0 },
    { y: 0.0335, rx: 0.0396, rz: 0.1035, z: 0.046, v: 0.16 },
    { y: 0.043, rx: 0.039, rz: 0.088, z: 0.0305, v: 0.32 },
    { y: 0.0545, rx: 0.0384, rz: 0.0725, z: 0.017, v: 0.5 },
    { y: 0.068, rx: 0.0382 * wFactor, rz: 0.058, z: 0.006, v: 0.68 },
    { y: 0.0825, rx: 0.0388 * wFactor, rz: 0.0475 * wFactor, z: -0.002, v: 0.85 },
    { y: 0.0965, rx: 0.0396 * wFactor, rz: 0.0435 * wFactor, z: -0.005, v: 1.0 },
  ];
}

function interpolateUpperRing(
  rings: ReadonlyArray<ShoeUpperRingSpec>,
  y: number
): { y: number; rx: number; rz: number; z: number; v: number } {
  const first = rings[0];
  const last = rings[rings.length - 1];
  const clampedY = Math.min(Math.max(y, first.y), last.y);

  let r0 = first;
  let r1 = last;
  for (let i = 0; i < rings.length - 1; i++) {
    if (clampedY >= rings[i].y && clampedY <= rings[i + 1].y) {
      r0 = rings[i];
      r1 = rings[i + 1];
      break;
    }
  }
  const span = Math.max(r1.y - r0.y, 1e-6);
  const t = (clampedY - r0.y) / span;
  return {
    y: clampedY,
    rx: r0.rx + (r1.rx - r0.rx) * t,
    rz: r0.rz + (r1.rz - r0.rz) * t,
    z: r0.z + (r1.z - r0.z) * t,
    v: r0.v + (r1.v - r0.v) * t,
  };
}

/**
 * Samples the exact 360-degree surface point and outward normal on the Chuck 70
 * canvas upper loft at polar angle `theta` (0 = rear heel, PI = front toe).
 */
export function sampleShoeUpperSurfaceAtAngle(
  rings: ReadonlyArray<ShoeUpperRingSpec>,
  fx: number,
  y: number,
  theta: number,
  side = 1
): ShoeSurfaceSample {
  const samplePt = (sy: number, st: number): THREE.Vector3 => {
    const ring = interpolateUpperRing(rings, sy);
    const sinT = Math.sin(st);
    const cosT = Math.cos(st);
    const shape = evaluateChuck70LastShape(sinT, cosT, side, ring.v);
    const px = fx - sinT * ring.rx * shape.rxMul;
    const pz = ring.z - cosT * ring.rz * shape.rzMul;
    return new THREE.Vector3(px, ring.y, pz);
  };

  const point = samplePt(y, theta);
  const epsT = 0.025;
  const epsY = 0.0015;
  const pTm = samplePt(y, theta - epsT);
  const pTp = samplePt(y, theta + epsT);
  const pYm = samplePt(y - epsY, theta);
  const pYp = samplePt(y + epsY, theta);

  const tt = pTp.sub(pTm);
  const ty = pYp.sub(pYm);
  if (tt.lengthSq() > 1e-14) tt.normalize();
  if (ty.lengthSq() > 1e-14) ty.normalize();
  const normal = new THREE.Vector3().crossVectors(ty, tt);
  if (normal.lengthSq() < 1e-10) {
    normal.set(-Math.sin(theta), 0.35, -Math.cos(theta));
  }
  normal.normalize();
  // Ensure normal points outward from ring centerline
  const ringMid = interpolateUpperRing(rings, y);
  const radial = new THREE.Vector3(point.x - fx, 0, point.z - ringMid.z);
  if (normal.dot(radial) < 0) {
    normal.negate();
  }

  return { point, normal };
}

/**
 * Samples the exact front instep surface point and outward normal on the Chuck 70
 * canvas upper loft for a given horizontal offset `relX`, so tongue, eyestays,
 * eyelets, and flat woven shoelaces sit flush with zero floating gap.
 */
export function sampleShoeUpperFrontSurface(
  rings: ReadonlyArray<ShoeUpperRingSpec>,
  fx: number,
  y: number,
  relX: number,
  side = 1
): ShoeSurfaceSample {
  const ring = interpolateUpperRing(rings, y);
  // Solve monotonically increasing x(theta) on front half theta in [PI * 0.54, PI * 1.46]
  let lo = Math.PI * 0.54;
  let hi = Math.PI * 1.46;
  for (let iter = 0; iter < 12; iter++) {
    const mid = 0.5 * (lo + hi);
    const sinM = Math.sin(mid);
    const cosM = Math.cos(mid);
    const shape = evaluateChuck70LastShape(sinM, cosM, side, ring.v);
    const xMid = -sinM * ring.rx * shape.rxMul;
    if (xMid < relX) lo = mid;
    else hi = mid;
  }
  const theta = 0.5 * (lo + hi);
  return sampleShoeUpperSurfaceAtAngle(rings, fx, y, theta, side);
}

/**
 * Builds a flat braided cotton shoelace ribbon (elliptical flat cross-section)
 * swept along `points` with cross-section aligned directly to the shoe instep
 * surface normals so laces lie flat, clean, and twist-free.
 */
function buildFlatLaceRibbon(
  points: THREE.Vector3[],
  normals: THREE.Vector3[],
  halfWidth: number,
  halfThick: number,
  lengthSegs = 14,
  radialSegs = 8
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const nRings = lengthSegs + 1;
  const stride = radialSegs + 1;
  const tangent = new THREE.Vector3();
  const up = new THREE.Vector3();
  const side = new THREE.Vector3();

  for (let i = 0; i <= lengthSegs; i++) {
    const u = i / lengthSegs;
    const center = curve.getPointAt(u);
    curve.getTangentAt(u, tangent).normalize();

    // Interpolate surface normal cleanly along the path
    const nf = u * (normals.length - 1);
    const nIdx = Math.min(Math.floor(nf), normals.length - 2);
    const nFrac = nf - nIdx;
    up.copy(normals[nIdx]).lerp(normals[nIdx + 1], nFrac).normalize();

    // Orthogonalize ribbon frame so flat face lies parallel to shoe instep
    side.crossVectors(tangent, up);
    if (side.lengthSq() < 1e-8) {
      side.set(1, 0, 0);
    } else {
      side.normalize();
    }
    up.crossVectors(side, tangent).normalize();

    // Gently narrow very tips so ends seat crisply inside metal eyelets
    const endPinch = 0.78 + 0.22 * Math.sin(u * Math.PI);
    const hw = halfWidth * endPinch;
    const ht = halfThick;

    for (let j = 0; j <= radialSegs; j++) {
      const ang = (j / radialSegs) * Math.PI * 2;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const px = center.x + side.x * (ca * hw) + up.x * (sa * ht);
      const py = center.y + side.y * (ca * hw) + up.y * (sa * ht);
      const pz = center.z + side.z * (ca * hw) + up.z * (sa * ht);
      positions.push(px, py, pz);
      uvs.push(u * 2.5, j / radialSegs);
    }
  }

  for (let i = 0; i < nRings - 1; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const b = a + 1;
      const c = (i + 1) * stride + j;
      const d = c + 1;
      indices.push(a, c, d, a, d, b);
    }
  }

  // Cap both ends cleanly
  const startCapIdx = positions.length / 3;
  const p0 = curve.getPointAt(0);
  positions.push(p0.x, p0.y, p0.z);
  uvs.push(0, 0.5);
  for (let j = 0; j < radialSegs; j++) {
    indices.push(startCapIdx, j + 1, j);
  }

  const endCapIdx = positions.length / 3;
  const p1 = curve.getPointAt(1);
  positions.push(p1.x, p1.y, p1.z);
  uvs.push(1, 0.5);
  const lastRow = (nRings - 1) * stride;
  for (let j = 0; j < radialSegs; j++) {
    indices.push(endCapIdx, lastRow + j, lastRow + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function buildMergedShoesGeometry(
  rig: HumanoidSkeletonResult,
  hRatio: number,
  wFactor: number
): ShoesGeometryResult {
  const upperParts: THREE.BufferGeometry[] = [];
  const soleParts: THREE.BufferGeometry[] = [];
  const laceParts: THREE.BufferGeometry[] = [];
  const sockParts: THREE.BufferGeometry[] = [];
  const hardwareParts: THREE.BufferGeometry[] = [];
  const bones = rig.boneDefs;

  const upperOuterSpecs = getShoeUpperRingSpecs(wFactor);

  [1, -1].forEach((side) => {
    const isLeft = side === 1;
    const legIdx = isLeft ? BONE_IDX.LeftLeg : BONE_IDX.RightLeg;
    const footIdx = isLeft ? BONE_IDX.LeftFoot : BONE_IDX.RightFoot;
    const toeIdx = isLeft ? BONE_IDX.LeftToeBase : BONE_IDX.RightToeBase;

    const pAnkle = bones[footIdx].pos;
    const pToe = bones[toeIdx].pos;
    const fx = pAnkle.x;

    const footWeightFn = (_x: number, y: number, z: number): SkinWeightPair[] => {
      const tToe = smoothstep(pToe.z - 0.025, pToe.z + 0.045, z);
      const tAnkle = smoothstep(0.065 * hRatio, 0.105 * hRatio, y);
      const wLeg = tAnkle * 0.65;
      const wFoot = (1 - wLeg) * (1 - tToe);
      const wToe = (1 - wLeg) * tToe;
      return [
        [legIdx, wLeg],
        [footIdx, wFoot],
        [toeIdx, wToe],
      ];
    };

    // 1. Ethnic patterned socks tucked cleanly inside shoe collar & denim cuff
    const sockRings = [
      { center: new THREE.Vector3(fx, 0.048 * hRatio, -0.005), rx: 0.027 * wFactor, rz: 0.029 * wFactor },
      { center: new THREE.Vector3(fx, 0.088 * hRatio, -0.005), rx: 0.032 * wFactor, rz: 0.034 * wFactor },
      { center: new THREE.Vector3(fx, 0.104 * hRatio, -0.005), rx: 0.0355 * wFactor, rz: 0.038 * wFactor },
      { center: new THREE.Vector3(fx, 0.165 * hRatio, -0.005), rx: 0.0375 * wFactor, rz: 0.04 * wFactor },
    ];
    const sockGeo = createOrganicLoft(sockRings, 18, { capBottom: true, capTop: true });
    attachSkinWeights(sockGeo, (_x, y) => {
      const tLeg = smoothstep(0.065 * hRatio, 0.1 * hRatio, y);
      return [
        [legIdx, tLeg],
        [footIdx, 1 - tLeg],
      ];
    });
    sockParts.push(sockGeo);

    // 2. Sculpted Multi-Profile Vulcanized Midsole + Dark Gum Outsole Rim
    const soleShapeFn = (_theta: number, _v: number, sinT: number, cosT: number) =>
      evaluateChuck70LastShape(sinT, cosT, side, 0);

    const soleRingDefs = [
      { y: 0.0, rx: 0.0402, rz: 0.1162, z: 0.058 },
      { y: 0.0032, rx: 0.042, rz: 0.1186, z: 0.058 },
      { y: 0.0046, rx: 0.0426, rz: 0.1194, z: 0.058 },
      { y: 0.014, rx: 0.0424, rz: 0.119, z: 0.058 },
      { y: 0.0228, rx: 0.0428, rz: 0.1196, z: 0.058 },
      { y: 0.026, rx: 0.0412, rz: 0.1174, z: 0.058 },
      { y: 0.0265, rx: 0.0372, rz: 0.1112, z: 0.058 },
    ];
    const soleRings = soleRingDefs.map((sr) => ({
      center: new THREE.Vector3(fx, sr.y, sr.z),
      rx: sr.rx,
      rz: sr.rz,
      shapeFn: soleShapeFn,
    }));
    const soleGeo = createOrganicLoft(soleRings, 36, { capBottom: true, capTop: true });
    // Map outsole + glossy foxing wall onto lower half of 1024x512 shoeSoleCanvas (v in [0.02, 0.48])
    remapUVsToRect(soleGeo, 0.0, 1.0, 0.02, 0.48);
    attachSkinWeights(soleGeo, footWeightFn);
    soleParts.push(soleGeo);

    // 3. Seamless Tapered Diamond-Knurled Rubber Toe Bumper (zero harsh side cut)
    const bumperArcStart = Math.PI * 0.72;
    const bumperArcLen = Math.PI * 0.56;
    const bmpSegU = 24;
    const bmpProfile = [
      { y: 0.004, radMul: 0.3, v: 0.0 },
      { y: 0.0056, radMul: 0.95, v: 0.14 },
      { y: 0.014, radMul: 1.0, v: 0.5 },
      { y: 0.0226, radMul: 0.96, v: 0.86 },
      { y: 0.0246, radMul: 0.25, v: 1.0 },
    ];
    const bmpStride = bmpSegU + 1;
    const bmpPos: number[] = [];
    const bmpUv: number[] = [];
    const bmpIdx: number[] = [];
    for (let iv = 0; iv < bmpProfile.length; iv++) {
      const bp = bmpProfile[iv];
      for (let iu = 0; iu <= bmpSegU; iu++) {
        const tu = iu / bmpSegU;
        const theta = bumperArcStart + tu * bumperArcLen;
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);
        const shape = evaluateChuck70LastShape(sinT, cosT, side, 0);
        // Smooth sine-taper to 0 at both side ends so bumper blends seamlessly into foxing wall
        const sideTaper = Math.pow(Math.sin(tu * Math.PI), 0.48);
        const proud = 0.00145 * bp.radMul * sideTaper;
        const px = fx - sinT * (0.0425 * shape.rxMul + proud);
        const pz = 0.058 - cosT * (0.1192 * shape.rzMul + proud);
        bmpPos.push(px, bp.y, pz);
        bmpUv.push(tu, bp.v);
      }
    }
    for (let iv = 0; iv < bmpProfile.length - 1; iv++) {
      for (let iu = 0; iu < bmpSegU; iu++) {
        const a = iv * bmpStride + iu;
        const b = a + 1;
        const c = (iv + 1) * bmpStride + iu;
        const d = c + 1;
        // Outward (+Z) winding: (b - a) x (c - a) = (+X) x (+Y) = +Z
        bmpIdx.push(a, b, d, a, d, c);
      }
    }
    const bumperGeo = new THREE.BufferGeometry();
    bumperGeo.setAttribute('position', new THREE.Float32BufferAttribute(bmpPos, 3));
    bumperGeo.setAttribute('uv', new THREE.Float32BufferAttribute(bmpUv, 2));
    bumperGeo.setIndex(bmpIdx);
    bumperGeo.computeVertexNormals();
    // Map cleanly to dedicated high-res diamond-knurled bumper tile on shoeSoleCanvas
    remapUVsToRect(bumperGeo, 0.51, 0.83, 0.55, 0.95);
    attachSkinWeights(bumperGeo, footWeightFn);
    soleParts.push(bumperGeo);

    // 4. Sleek Contour-Matched Glossy Chuck 70 Rubber Toe Cap (exact perimeter fit, zero overhang)
    const tcArcStart = Math.PI * 0.69;
    const tcArcEnd = Math.PI * 1.31;
    const rSegs = 10;
    const aSegs = 24;
    const tcStride = aSegs + 1;
    const tcPos: number[] = [];
    const tcUv: number[] = [];
    const tcIdx: number[] = [];
    for (let ir = 0; ir <= rSegs; ir++) {
      const rf = ir / rSegs; // 0 = rear vamp smile seam, 1 = front midsole bevel rim
      for (let ia = 0; ia <= aSegs; ia++) {
        const af = ia / aSegs;
        const theta = tcArcStart + af * (tcArcEnd - tcArcStart);
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);
        const centerFactor = Math.sin(af * Math.PI); // 0 at left/right corners, 1 at center toe

        // Outer rim sits flush on midsole top bevel
        const soleShape = evaluateChuck70LastShape(sinT, cosT, side, 0);
        const rimX = fx - sinT * (0.0414 * soleShape.rxMul);
        const rimZ = 0.058 - cosT * (0.1176 * soleShape.rzMul);
        const rimY = 0.0252;

        // Rear smile seam hugs the canvas vamp cleanly (0.0428 at center, tapering down to rim at sides)
        const rearY = rimY + 0.0176 * Math.pow(centerFactor, 0.72);
        const rearSurf = sampleShoeUpperSurfaceAtAngle(upperOuterSpecs, fx, rearY, theta, side);
        const rearPt = rearSurf.point.clone().addScaledVector(rearSurf.normal, 0.00085);

        // Smooth convex Chuck 70 toe-cap dome interpolation
        const easeRf = Math.pow(rf, 0.94);
        let px = rearPt.x + (rimX - rearPt.x) * easeRf;
        let pz = rearPt.z + (rimZ - rearPt.z) * easeRf;
        const baseY = rearPt.y + (rimY - rearPt.y) * Math.pow(rf, 1.32);
        const domeLift = Math.sin(rf * Math.PI) * 0.0044 * Math.pow(centerFactor, 0.85);
        // Subtle crisp rolled rubber tuck along the rear edge
        const rearRoll = (1 - smoothstep(0, 0.14, rf)) * -0.0006;
        let py = baseY + domeLift + rearRoll;

        // Keep dome cleanly outside the canvas upper underneath (zero brown bleed-through)
        if (rf > 0.04 && rf < 0.96) {
          const underSurf = sampleShoeUpperSurfaceAtAngle(upperOuterSpecs, fx, Math.max(py, 0.0245), theta, side);
          const minZ = underSurf.point.z + 0.0016 * Math.max(0.25, centerFactor);
          if (pz < minZ) {
            pz = minZ;
          }
          px += -sinT * Math.sin(rf * Math.PI) * 0.0011 * (1 - centerFactor * 0.45);
        }

        tcPos.push(px, py, pz);
        tcUv.push(af, 1 - rf);
      }
    }
    for (let ir = 0; ir < rSegs; ir++) {
      for (let ia = 0; ia < aSegs; ia++) {
        const a = ir * tcStride + ia;
        const b = a + 1;
        const c = (ir + 1) * tcStride + ia;
        const d = c + 1;
        // Outward (+Y/+Z) winding: (c - a) x (b - a) = (0,-1,+1) x (+1,0,0) = (0,+1,+1)
        tcIdx.push(a, c, d, a, d, b);
      }
    }
    const toeCapGeo = new THREE.BufferGeometry();
    toeCapGeo.setAttribute('position', new THREE.Float32BufferAttribute(tcPos, 3));
    toeCapGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tcUv, 2));
    toeCapGeo.setIndex(tcIdx);
    toeCapGeo.computeVertexNormals();
    // Map smooth glossy toe cap onto upper-left clean rubber region of shoeSoleCanvas
    remapUVsToRect(toeCapGeo, 0.03, 0.46, 0.55, 0.95);
    attachSkinWeights(toeCapGeo, footWeightFn);
    soleParts.push(toeCapGeo);

    // 5. Authentic 3D Vintage Black Chuck 70 Rear Heel License Plate
    const hpSegU = 8;
    const hpSegV = 4;
    const hpStride = hpSegU + 1;
    const hpPos: number[] = [];
    const hpUv: number[] = [];
    const hpIdx: number[] = [];
    const hpHalfArc = 0.24; // ~16mm crisp curved black badge on rear foxing
    const hpYMin = 0.0056;
    const hpYMax = 0.0218;
    for (let iv = 0; iv <= hpSegV; iv++) {
      const tv = iv / hpSegV;
      const py = hpYMin + tv * (hpYMax - hpYMin);
      const edgeBevelV = Math.sin(tv * Math.PI);
      for (let iu = 0; iu <= hpSegU; iu++) {
        const tu = iu / hpSegU;
        const theta = (tu * 2 - 1) * hpHalfArc;
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);
        const shape = evaluateChuck70LastShape(sinT, cosT, side, 0);
        const edgeBevelU = Math.sin(tu * Math.PI);
        const proud = 0.00045 + 0.00075 * Math.min(1, Math.sqrt(edgeBevelU * edgeBevelV) * 1.45);
        const px = fx - sinT * (0.0424 * shape.rxMul + proud);
        const pz = 0.058 - cosT * (0.1192 * shape.rzMul + proud);
        hpPos.push(px, py, pz);
        hpUv.push(tu, tv);
      }
    }
    for (let iv = 0; iv < hpSegV; iv++) {
      for (let iu = 0; iu < hpSegU; iu++) {
        const a = iv * hpStride + iu;
        const b = a + 1;
        const c = (iv + 1) * hpStride + iu;
        const d = c + 1;
        // Outward (-Z) winding at rear heel: (b - a) x (c - a) = (-X) x (+Y) = -Z
        hpIdx.push(a, b, d, a, d, c);
      }
    }
    const heelPlateGeo = new THREE.BufferGeometry();
    heelPlateGeo.setAttribute('position', new THREE.Float32BufferAttribute(hpPos, 3));
    heelPlateGeo.setAttribute('uv', new THREE.Float32BufferAttribute(hpUv, 2));
    heelPlateGeo.setIndex(hpIdx);
    heelPlateGeo.computeVertexNormals();
    remapUVsToRect(heelPlateGeo, 0.875, 0.985, 0.56, 0.94);
    attachSkinWeights(heelPlateGeo, footWeightFn);
    soleParts.push(heelPlateGeo);

    // 6. Sculpted Anatomical 12oz Duck Canvas Upper
    const upperRings = [
      ...upperOuterSpecs,
      { y: 0.094, rx: 0.0345 * wFactor, rz: 0.038 * wFactor, z: -0.005, v: 1.0 },
    ].map((ur) => ({
      center: new THREE.Vector3(fx, ur.y, ur.z),
      rx: ur.rx,
      rz: ur.rz,
      shapeFn: (_theta: number, _v: number, sinT: number, cosT: number) =>
        evaluateChuck70LastShape(sinT, cosT, side, ur.v),
    }));
    const upperGeo = createOrganicLoft(upperRings, 36);
    // Map main canvas upper onto lower 70% of 1024x512 shoeUpperCanvas (crisp 2.9:1 ratio)
    remapUVsToRect(upperGeo, 0.0, 1.0, 0.02, 0.7);
    attachSkinWeights(upperGeo, footWeightFn);
    upperParts.push(upperGeo);

    // 7. Recessed Canvas Tongue peeking smoothly above collar & hugging exact front contour
    const tongueMinY = 0.041;
    const tongueMaxY = 0.0985;
    const tgSegU = 10;
    const tgSegV = 14;
    const tgStride = tgSegU + 1;
    const tgPos: number[] = [];
    const tgUv: number[] = [];
    const tgIdx: number[] = [];
    for (let iv = 0; iv <= tgSegV; iv++) {
      const tv = iv / tgSegV;
      const y = tongueMinY + tv * (tongueMaxY - tongueMinY);
      const halfW = (0.0135 + tv * 0.0046) * (1 - smoothstep(0.86, 1.0, tv) * 0.24);
      const topOutwardCurl = smoothstep(0.84, 1.0, tv) * 0.0011;
      for (let iu = 0; iu <= tgSegU; iu++) {
        const tu = iu / tgSegU;
        const su = tu * 2 - 1;
        const surf = sampleShoeUpperFrontSurface(upperOuterSpecs, fx, Math.min(y, 0.0965), su * halfW, side);
        const yExtra = Math.max(0, y - 0.0965);
        // Subtle padded tongue crown (1.05mm center tapering cleanly at sides)
        const lift = 0.00035 + (1 - su * su) * 0.00075 + topOutwardCurl;
        const p = surf.point.clone().addScaledVector(surf.normal, lift);
        p.y += yExtra;
        tgPos.push(p.x, p.y, p.z);
        tgUv.push(tu, tv);
      }
    }
    for (let iv = 0; iv < tgSegV; iv++) {
      for (let iu = 0; iu < tgSegU; iu++) {
        const a = iv * tgStride + iu;
        const b = a + 1;
        const c = (iv + 1) * tgStride + iu;
        const d = c + 1;
        tgIdx.push(a, b, d, a, d, c);
      }
    }
    const tongueGeo = new THREE.BufferGeometry();
    tongueGeo.setAttribute('position', new THREE.Float32BufferAttribute(tgPos, 3));
    tongueGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tgUv, 2));
    tongueGeo.setIndex(tgIdx);
    tongueGeo.computeVertexNormals();
    remapUVsToRect(tongueGeo, 0.175, 0.425, 0.745, 0.97);
    attachSkinWeights(tongueGeo, footWeightFn);
    upperParts.push(tongueGeo);

    // 8. 3D Layered Stitched Left & Right Eyestay Facing Strips (where eyelets rivet in)
    const eyestayMinY = 0.0415;
    const eyestayMaxY = 0.0955;
    [-1, 1].forEach((es) => {
      const esSegU = 4;
      const esSegV = 12;
      const esStride = esSegU + 1;
      const esPos: number[] = [];
      const esUv: number[] = [];
      const esIdx: number[] = [];
      for (let iv = 0; iv <= esSegV; iv++) {
        const tv = iv / esSegV;
        const y = eyestayMinY + tv * (eyestayMaxY - eyestayMinY);
        const innerX = es * (0.0082 + tv * 0.0044);
        const stripW = 0.0112;
        for (let iu = 0; iu <= esSegU; iu++) {
          const tu = iu / esSegU;
          const relX = innerX + es * (tu * stripW);
          const surf = sampleShoeUpperFrontSurface(upperOuterSpecs, fx, y, relX, side);
          // Beveled crisp doubled-canvas thickness (1.05mm body tapering to 0.2mm at edges)
          const edgeBevel = Math.sin(tu * Math.PI);
          const endBevel = Math.sin(Math.min(Math.max(tv, 0.04), 0.96) * Math.PI);
          const lift = 0.00025 + 0.00095 * Math.pow(edgeBevel, 0.45) * Math.min(1, endBevel * 1.4);
          const p = surf.point.clone().addScaledVector(surf.normal, lift);
          esPos.push(p.x, p.y, p.z);
          esUv.push(tu, tv);
        }
      }
      for (let iv = 0; iv < esSegV; iv++) {
        for (let iu = 0; iu < esSegU; iu++) {
          const a = iv * esStride + iu;
          const b = a + 1;
          const c = (iv + 1) * esStride + iu;
          const d = c + 1;
          if (es > 0) esIdx.push(a, b, d, a, d, c);
          else esIdx.push(a, d, b, a, c, d);
        }
      }
      const esGeo = new THREE.BufferGeometry();
      esGeo.setAttribute('position', new THREE.Float32BufferAttribute(esPos, 3));
      esGeo.setAttribute('uv', new THREE.Float32BufferAttribute(esUv, 2));
      esGeo.setIndex(esIdx);
      esGeo.computeVertexNormals();
      remapUVsToRect(esGeo, 0.468, 0.695, 0.745, 0.97);
      attachSkinWeights(esGeo, footWeightFn);
      upperParts.push(esGeo);
    });

    // 9. 3D Canvas Rear Heel Counter Backstay Spine Tape
    const hsSegU = 6;
    const hsSegV = 10;
    const hsStride = hsSegU + 1;
    const hsPos: number[] = [];
    const hsUv: number[] = [];
    const hsIdx: number[] = [];
    for (let iv = 0; iv <= hsSegV; iv++) {
      const tv = iv / hsSegV;
      const y = 0.025 + tv * (0.0955 - 0.025);
      const halfArc = 0.24 - tv * 0.04;
      for (let iu = 0; iu <= hsSegU; iu++) {
        const tu = iu / hsSegU;
        const theta = (tu * 2 - 1) * halfArc;
        const surf = sampleShoeUpperSurfaceAtAngle(upperOuterSpecs, fx, y, theta, side);
        const edgeBevel = Math.pow(Math.sin(tu * Math.PI), 0.45);
        const lift = 0.00025 + 0.0007 * edgeBevel;
        const p = surf.point.clone().addScaledVector(surf.normal, lift);
        hsPos.push(p.x, p.y, p.z);
        hsUv.push(tu, tv);
      }
    }
    for (let iv = 0; iv < hsSegV; iv++) {
      for (let iu = 0; iu < hsSegU; iu++) {
        const a = iv * hsStride + iu;
        const b = a + 1;
        const c = (iv + 1) * hsStride + iu;
        const d = c + 1;
        // Outward (-Z) winding at rear heel backstay
        hsIdx.push(a, b, d, a, d, c);
      }
    }
    const heelStripGeo = new THREE.BufferGeometry();
    heelStripGeo.setAttribute('position', new THREE.Float32BufferAttribute(hsPos, 3));
    heelStripGeo.setAttribute('uv', new THREE.Float32BufferAttribute(hsUv, 2));
    heelStripGeo.setIndex(hsIdx);
    heelStripGeo.computeVertexNormals();
    remapUVsToRect(heelStripGeo, 0.74, 0.965, 0.745, 0.97);
    attachSkinWeights(heelStripGeo, footWeightFn);
    upperParts.push(heelStripGeo);

    // 10. Perfectly Circular 3D Medial All Star Ankle Patch (MEDIAL / INNER ankle ONLY!)
    // Left foot (side=+1) medial is -X (theta = PI * 0.44); Right foot (side=-1) medial is +X (theta = PI * 1.56)
    const medialTheta = isLeft ? Math.PI * 0.44 : Math.PI * 1.56;
    const patchCenterY = 0.0675;
    const patchRadius = 0.0132;
    const pRadSegs = 20;
    const pRingSegs = 3;
    const patchPos: number[] = [];
    const patchUv: number[] = [];
    const patchIdx: number[] = [];

    const patchCenterSurf = sampleShoeUpperSurfaceAtAngle(
      upperOuterSpecs,
      fx,
      patchCenterY,
      medialTheta,
      side
    );
    const pCenterPt = patchCenterSurf.point.clone().addScaledVector(patchCenterSurf.normal, 0.00095);
    patchPos.push(pCenterPt.x, pCenterPt.y, pCenterPt.z);
    patchUv.push(0.5, 0.5);

    for (let ir = 1; ir <= pRingSegs; ir++) {
      const rf = ir / pRingSegs;
      const lift = ir === pRingSegs ? 0.00032 : 0.0009;
      for (let iseg = 0; iseg < pRadSegs; iseg++) {
        const ang = (iseg / pRadSegs) * Math.PI * 2;
        const ca = Math.cos(ang);
        const sa = Math.sin(ang);
        const py = patchCenterY + sa * patchRadius * rf;
        // Convert tangent arc length to polar angle on ankle radius (~0.046m)
        const dTheta = ((ca * patchRadius * rf) / 0.046) * (isLeft ? 1 : -1);
        const surf = sampleShoeUpperSurfaceAtAngle(
          upperOuterSpecs,
          fx,
          py,
          medialTheta + dTheta,
          side
        );
        const pt = surf.point.clone().addScaledVector(surf.normal, lift);
        patchPos.push(pt.x, pt.y, pt.z);
        patchUv.push(0.5 + ca * 0.48 * rf, 0.5 + sa * 0.48 * rf);
      }
    }
    // Inner fan with verified outward medial winding (Left medial = -X, Right medial = +X)
    for (let iseg = 0; iseg < pRadSegs; iseg++) {
      const next = (iseg + 1) % pRadSegs;
      const v1 = 1 + iseg;
      const v2 = 1 + next;
      if (isLeft) patchIdx.push(0, v1, v2);
      else patchIdx.push(0, v2, v1);
    }
    // Outer concentric rings
    for (let ir = 1; ir < pRingSegs; ir++) {
      const r0Start = 1 + (ir - 1) * pRadSegs;
      const r1Start = 1 + ir * pRadSegs;
      for (let iseg = 0; iseg < pRadSegs; iseg++) {
        const next = (iseg + 1) % pRadSegs;
        const a = r0Start + iseg;
        const b = r0Start + next;
        const c = r1Start + iseg;
        const d = r1Start + next;
        if (isLeft) patchIdx.push(a, c, d, a, d, b);
        else patchIdx.push(a, b, d, a, d, c);
      }
    }
    const patchGeo = new THREE.BufferGeometry();
    patchGeo.setAttribute('position', new THREE.Float32BufferAttribute(patchPos, 3));
    patchGeo.setAttribute('uv', new THREE.Float32BufferAttribute(patchUv, 2));
    patchGeo.setIndex(patchIdx);
    patchGeo.computeVertexNormals();
    // Map onto 1:1 square 128x128 All Star emblem region on 1024x512 shoeUpperCanvas
    remapUVsToRect(patchGeo, 0.0156, 0.1406, 0.7344, 0.9844);
    attachSkinWeights(patchGeo, footWeightFn);
    upperParts.push(patchGeo);

    // 11. 6 Pairs of Crisp Silver Riveted Metal Eyelets + 2 Iconic Medial Arch Ventilation Grommets
    const eyeletTs = [0.08, 0.23, 0.38, 0.53, 0.68, 0.83];
    const eyeletAnchors: Array<{ y: number; halfW: number }> = [];

    eyeletTs.forEach((tv) => {
      const y = eyestayMinY + tv * (eyestayMaxY - eyestayMinY);
      const halfW = 0.0132 + tv * 0.0044;
      eyeletAnchors.push({ y, halfW });

      [-1, 1].forEach((es) => {
        const surf = sampleShoeUpperFrontSurface(upperOuterSpecs, fx, y, es * halfW, side);
        const ePos = surf.point.clone().addScaledVector(surf.normal, 0.00125);
        const ring = new THREE.TorusGeometry(0.00225, 0.00066, 8, 16);
        const eQuat = new THREE.Quaternion().setFromUnitVectors(
          new THREE.Vector3(0, 0, 1),
          surf.normal
        );
        ring.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(eQuat));
        ring.translate(ePos.x, ePos.y, ePos.z);
        attachSkinWeights(ring, footWeightFn);
        hardwareParts.push(ring);
      });
    });

    // Two iconic Chuck 70 medial arch ventilation grommets right above the midsole foxing tape
    const ventThetas = isLeft
      ? [Math.PI * 0.45, Math.PI * 0.54]
      : [Math.PI * 1.55, Math.PI * 1.46];
    ventThetas.forEach((vt) => {
      const vSurf = sampleShoeUpperSurfaceAtAngle(upperOuterSpecs, fx, 0.036, vt, side);
      const vPos = vSurf.point.clone().addScaledVector(vSurf.normal, 0.00065);
      const ventRing = new THREE.TorusGeometry(0.0021, 0.00055, 6, 14);
      const vQuat = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 0, 1),
        vSurf.normal
      );
      ventRing.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(vQuat));
      ventRing.translate(vPos.x, vPos.y, vPos.z);
      attachSkinWeights(ventRing, footWeightFn);
      hardwareParts.push(ventRing);
    });

    // 12. Flat Woven Cotton Shoelaces (real flat sneaker lace ribbons hugging curved tongue)
    function addFlatSurfaceLace(
      yA: number,
      dxA: number,
      yB: number,
      dxB: number,
      isOverStrand: boolean,
      halfWidth = 0.00255,
      halfThick = 0.00068
    ) {
      const pts: THREE.Vector3[] = [];
      const norms: THREE.Vector3[] = [];
      const steps = 10;
      // Distinct over/under fabric stacking depth so crisscrossed flat laces never Z-fight
      const midLift = isOverStrand ? 0.00295 : 0.00185;
      const endLift = 0.00085;
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const y = yA + (yB - yA) * u;
        const dx = dxA + (dxB - dxA) * u;
        const surf = sampleShoeUpperFrontSurface(upperOuterSpecs, fx, y, dx, side);
        const arch = Math.pow(Math.sin(u * Math.PI), 0.72);
        const lift = endLift + (midLift - endLift) * arch;
        pts.push(surf.point.clone().addScaledVector(surf.normal, lift));
        norms.push(surf.normal.clone());
      }
      const ribbon = buildFlatLaceRibbon(pts, norms, halfWidth, halfThick, 14, 8);
      attachSkinWeights(ribbon, footWeightFn);
      laceParts.push(ribbon);
    }

    // Bottom straight horizontal lace bar right above the rubber toe cap
    addFlatSurfaceLace(
      eyeletAnchors[0].y,
      -eyeletAnchors[0].halfW,
      eyeletAnchors[0].y,
      eyeletAnchors[0].halfW,
      false,
      0.0027,
      0.00072
    );

    // 5 crisp crisscross flat lace X-crossings
    for (let e = 0; e < eyeletAnchors.length - 1; e++) {
      const a0 = eyeletAnchors[e];
      const a1 = eyeletAnchors[e + 1];
      addFlatSurfaceLace(a0.y, -a0.halfW, a1.y, a1.halfW, false, 0.0025, 0.00066);
      addFlatSurfaceLace(a0.y, a0.halfW, a1.y, -a1.halfW, true, 0.0025, 0.00066);
    }

    // Top sculpted bow knot, 2 natural ribbon loops, and 2 relaxed hanging lace tails with aglets
    const topAnchor = eyeletAnchors[eyeletAnchors.length - 1];
    const knotY = topAnchor.y + 0.0014;
    const knotSurf = sampleShoeUpperFrontSurface(upperOuterSpecs, fx, knotY, 0, side);
    const knotCenter = knotSurf.point.clone().addScaledVector(knotSurf.normal, 0.0024);
    const knotGeo = new THREE.SphereGeometry(0.0031, 10, 8);
    knotGeo.scale(1.42, 0.76, 0.68);
    const knotQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      knotSurf.normal
    );
    knotGeo.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(knotQuat));
    knotGeo.translate(knotCenter.x, knotCenter.y, knotCenter.z);
    attachSkinWeights(knotGeo, footWeightFn);
    laceParts.push(knotGeo);

    [-1, 1].forEach((bSide) => {
      // Natural slightly asymmetrical hand-tied ribbon bow loop hugging upper instep
      const asym = bSide === 1 ? 1.04 : 0.96;
      const loopSamples: Array<[number, number, number]> = [
        [knotY + 0.0003, bSide * 0.0015, 0.0022],
        [knotY + 0.0032 * asym, bSide * 0.0068 * asym, 0.0029],
        [knotY + 0.0028 * asym, bSide * 0.0124 * asym, 0.0027],
        [knotY + 0.0006 * asym, bSide * 0.0154 * asym, 0.0022],
        [knotY - 0.0022, bSide * 0.0112 * asym, 0.002],
        [knotY - 0.0014, bSide * 0.0055 * asym, 0.0021],
        [knotY - 0.0005, bSide * 0.0016, 0.0022],
      ];
      const loopPts: THREE.Vector3[] = [];
      const loopNorms: THREE.Vector3[] = [];
      for (const [ly, ldx, llift] of loopSamples) {
        const s = sampleShoeUpperFrontSurface(upperOuterSpecs, fx, Math.min(ly, 0.0955), ldx, side);
        loopPts.push(s.point.clone().addScaledVector(s.normal, llift));
        loopNorms.push(s.normal.clone());
      }
      const loopRibbon = buildFlatLaceRibbon(loopPts, loopNorms, 0.0021, 0.00058, 18, 8);
      attachSkinWeights(loopRibbon, footWeightFn);
      laceParts.push(loopRibbon);

      // Relaxed hanging lace tail draping cleanly outside the top eyelets along upper eyestay
      const tailSamples: Array<[number, number, number]> = [
        [knotY - 0.0008, bSide * 0.0024, 0.0024],
        [knotY - 0.0038, bSide * 0.0098, 0.0028],
        [knotY - 0.0085, bSide * 0.0168, 0.0026],
        [knotY - 0.0148, bSide * 0.0212, 0.0023],
        [knotY - 0.0212, bSide * 0.0228, 0.0019],
      ];
      const tailPts: THREE.Vector3[] = [];
      const tailNorms: THREE.Vector3[] = [];
      for (const [ty, tdx, tlift] of tailSamples) {
        const s = sampleShoeUpperFrontSurface(upperOuterSpecs, fx, ty, tdx, side);
        tailPts.push(s.point.clone().addScaledVector(s.normal, tlift));
        tailNorms.push(s.normal.clone());
      }
      const tailRibbon = buildFlatLaceRibbon(tailPts, tailNorms, 0.00195, 0.00056, 14, 8);
      attachSkinWeights(tailRibbon, footWeightFn);
      laceParts.push(tailRibbon);

      // Crisp aglet lace tip seated at the end of the hanging tail
      const pPrev = tailPts[tailPts.length - 2];
      const pEnd = tailPts[tailPts.length - 1];
      const tailDir = pEnd.clone().sub(pPrev).normalize();
      const agletGeo = new THREE.CylinderGeometry(0.00082, 0.00072, 0.0052, 8);
      const agletQuat = new THREE.Quaternion().setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        tailDir
      );
      agletGeo.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(agletQuat));
      const agletCenter = pEnd.clone().addScaledVector(tailDir, 0.002);
      agletGeo.translate(agletCenter.x, agletCenter.y, agletCenter.z);
      attachSkinWeights(agletGeo, footWeightFn);
      hardwareParts.push(agletGeo);
    });
  });

  return {
    upperGeo: mergeSkinnedGeometries(upperParts),
    soleGeo: mergeSkinnedGeometries(soleParts),
    laceGeo: mergeSkinnedGeometries(laceParts),
    sockGeo: mergeSkinnedGeometries(sockParts),
    hardwareParts,
  };
}

export function buildMergedNecklaceGeometries(
  hRatio: number,
  wFactor: number
): NecklaceGeometryResult {
  const chainMetalParts: THREE.BufferGeometry[] = [];
  const silencerParts: THREE.BufferGeometry[] = [];
  const photoFaceParts: THREE.BufferGeometry[] = [];
  const textFaceParts: THREE.BufferGeometry[] = [];

  const tagW = 0.031;
  const tagH = 0.052;
  const tagR = tagW / 2;
  const holeLocalY = 0.0202;
  const holeRad = 0.0033;

  const pendantWeights = computeTorsoWeights(0, 1.2 * hRatio, 0.106 * wFactor, hRatio, wFactor);
  const necklaceWeightFn = (_x: number, y: number): SkinWeightPair[] => {
    if (y <= 1.29 * hRatio) return pendantWeights;
    const tUpper = smoothstep(1.29 * hRatio, 1.42 * hRatio, y);
    const neckPairs: SkinWeightPair[] = [
      [BONE_IDX.Spine2, 0.55],
      [BONE_IDX.Neck, 0.45],
    ];
    const map = new Map<number, number>();
    for (const [b, w] of pendantWeights) map.set(b, (map.get(b) || 0) + w * (1 - tUpper));
    for (const [b, w] of neckPairs) map.set(b, (map.get(b) || 0) + w * tUpper);
    return Array.from(map.entries());
  };

  function makeStadium(w: number, h: number, rad: number, withEyeletHole = false): THREE.Shape {
    const s = new THREE.Shape();
    const hw = w / 2;
    const hh = h / 2;
    const sh = Math.max(0.001, hh - rad);
    s.absarc(0, sh, rad, 0, Math.PI, false);
    s.lineTo(-hw, -sh);
    s.absarc(0, -sh, rad, Math.PI, Math.PI * 2, false);
    s.lineTo(hw, sh);
    if (withEyeletHole) {
      const holePath = new THREE.Path();
      holePath.absarc(0, holeLocalY, holeRad, 0, Math.PI * 2, true);
      s.holes.push(holePath);
    }
    return s;
  }

  function addDogTag(pos: THREE.Vector3, rotEuler: THREE.Euler, isPhotoFront: boolean) {
    const q = new THREE.Quaternion().setFromEuler(rotEuler);
    const m = new THREE.Matrix4().compose(pos, q, new THREE.Vector3(1, 1, 1));
    const rigidWeight = () => pendantWeights;

    const outer = makeStadium(tagW + 0.0054, tagH + 0.0054, tagR + 0.0027, false);
    outer.holes.push(makeStadium(tagW - 0.0014, tagH - 0.0014, tagR - 0.0007, false));
    const rubGeo = new THREE.ExtrudeGeometry(outer, {
      depth: 0.004,
      bevelEnabled: true,
      bevelThickness: 0.0009,
      bevelSize: 0.0007,
      bevelSegments: 1,
      curveSegments: 14,
    });
    rubGeo.translate(0, 0, -0.002);
    rubGeo.applyMatrix4(m);
    attachSkinWeights(rubGeo, rigidWeight);
    silencerParts.push(rubGeo);

    const plateGeo = new THREE.ExtrudeGeometry(makeStadium(tagW, tagH, tagR, true), {
      depth: 0.0018,
      bevelEnabled: false,
      curveSegments: 14,
    });
    plateGeo.translate(0, 0, -0.0009);
    plateGeo.applyMatrix4(m);
    attachSkinWeights(plateGeo, rigidWeight);
    chainMetalParts.push(plateGeo);

    const grommet = new THREE.TorusGeometry(holeRad + 0.0004, 0.00055, 8, 18);
    grommet.translate(0, holeLocalY, 0.00115);
    grommet.applyMatrix4(m);
    attachSkinWeights(grommet, rigidWeight);
    chainMetalParts.push(grommet);

    const faceGeo = new THREE.ShapeGeometry(
      makeStadium(tagW - 0.001, tagH - 0.001, tagR - 0.0005, true),
      14
    );
    const fp = faceGeo.attributes.position;
    const uvs = new Float32Array(fp.count * 2);
    for (let i = 0; i < fp.count; i++) {
      uvs[i * 2] = (fp.getX(i) + tagW / 2) / tagW;
      uvs[i * 2 + 1] = (fp.getY(i) + tagH / 2) / tagH;
    }
    faceGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    faceGeo.translate(0, 0, 0.00115);
    faceGeo.applyMatrix4(m);
    attachSkinWeights(faceGeo, rigidWeight);

    if (isPhotoFront) photoFaceParts.push(faceGeo);
    else textFaceParts.push(faceGeo);

    return {
      holePos: new THREE.Vector3(0, holeLocalY, 0).applyMatrix4(m),
      normal: new THREE.Vector3(0, 0, 1).applyQuaternion(q).normalize(),
      right: new THREE.Vector3(1, 0, 0).applyQuaternion(q).normalize(),
      up: new THREE.Vector3(0, 1, 0).applyQuaternion(q).normalize(),
    };
  }

  const tag1 = addDogTag(
    new THREE.Vector3(0.011 * wFactor, 1.19 * hRatio, 0.002 + 0.1065 * wFactor),
    new THREE.Euler(0.05, 0.07, 0.11),
    false
  );
  const tag2 = addDogTag(
    new THREE.Vector3(-0.012 * wFactor, 1.148 * hRatio, 0.002 + 0.1135 * wFactor),
    new THREE.Euler(0.06, -0.06, -0.1),
    true
  );

  const collarY = 1.409 * hRatio;
  const pAttach = tag1.holePos
    .clone()
    .addScaledVector(tag1.right, -0.0105)
    .addScaledVector(tag1.up, 0.021)
    .addScaledVector(tag1.normal, 0.0046);

  const chainPts = [
    new THREE.Vector3(0.0, collarY + 0.0195, -0.0535 * wFactor),
    new THREE.Vector3(-0.042 * wFactor, collarY + 0.0175, -0.037 * wFactor),
    new THREE.Vector3(-0.0565 * wFactor, collarY + 0.014, 0.002),
    new THREE.Vector3(-0.0485 * wFactor, collarY + 0.0112, 0.041 * wFactor),
    new THREE.Vector3(-0.0415 * wFactor, collarY - 0.007, 0.069 * wFactor),
    new THREE.Vector3(-0.036 * wFactor, 1.374 * hRatio, 0.09 * wFactor),
    new THREE.Vector3(-0.028 * wFactor, 1.33 * hRatio, 0.099 * wFactor),
    new THREE.Vector3(-0.02 * wFactor, 1.272 * hRatio, 0.002 + 0.1055 * wFactor),
    pAttach,
    tag1.holePos
      .clone()
      .addScaledVector(tag1.right, -0.0025)
      .addScaledVector(tag1.up, 0.0045)
      .addScaledVector(tag1.normal, 0.0044),
    tag1.holePos.clone(),
    tag1.holePos
      .clone()
      .addScaledVector(tag1.right, 0.0025)
      .addScaledVector(tag1.up, 0.0045)
      .addScaledVector(tag1.normal, -0.0046),
    tag1.holePos
      .clone()
      .addScaledVector(tag1.right, 0.0125)
      .addScaledVector(tag1.up, 0.024)
      .addScaledVector(tag1.normal, -0.0038),
    new THREE.Vector3(0.022 * wFactor, 1.272 * hRatio, 0.002 + 0.1055 * wFactor),
    new THREE.Vector3(0.028 * wFactor, 1.33 * hRatio, 0.099 * wFactor),
    new THREE.Vector3(0.036 * wFactor, 1.374 * hRatio, 0.09 * wFactor),
    new THREE.Vector3(0.0415 * wFactor, collarY - 0.007, 0.069 * wFactor),
    new THREE.Vector3(0.0485 * wFactor, collarY + 0.0112, 0.041 * wFactor),
    new THREE.Vector3(0.0565 * wFactor, collarY + 0.014, 0.002),
    new THREE.Vector3(0.042 * wFactor, collarY + 0.0175, -0.037 * wFactor),
  ];
  const mainCurve = new THREE.CatmullRomCurve3(chainPts, true);

  const wireGeo = new THREE.TubeGeometry(mainCurve, 96, 0.0012, 6, true);
  attachSkinWeights(wireGeo, necklaceWeightFn);
  chainMetalParts.push(wireGeo);

  const numBeads = 76;
  for (let i = 0; i < numBeads; i++) {
    const pt = mainCurve.getPointAt(i / numBeads);
    const b = new THREE.IcosahedronGeometry(0.0019, 0);
    b.translate(pt.x, pt.y, pt.z);
    attachSkinWeights(b, necklaceWeightFn);
    chainMetalParts.push(b);
  }

  const subMidLeft = pAttach
    .clone()
    .lerp(tag2.holePos, 0.52)
    .addScaledVector(tag2.right, -0.0045)
    .addScaledVector(tag2.normal, 0.0028);
  const subMidRight = pAttach
    .clone()
    .lerp(tag2.holePos, 0.44)
    .addScaledVector(tag2.right, 0.0038)
    .addScaledVector(tag2.normal, 0.0026);
  const subPts = [
    pAttach.clone().addScaledVector(tag1.normal, 0.0025).addScaledVector(tag1.up, 0.0022),
    pAttach.clone().addScaledVector(tag1.normal, -0.0022).addScaledVector(tag1.up, 0.0012),
    subMidLeft,
    tag2.holePos
      .clone()
      .addScaledVector(tag2.right, -0.0018)
      .addScaledVector(tag2.up, 0.0048)
      .addScaledVector(tag2.normal, 0.0045),
    tag2.holePos.clone(),
    tag2.holePos
      .clone()
      .addScaledVector(tag2.right, 0.0018)
      .addScaledVector(tag2.up, 0.0048)
      .addScaledVector(tag2.normal, -0.0046),
    tag2.holePos
      .clone()
      .addScaledVector(tag2.right, 0.0042)
      .addScaledVector(tag2.up, 0.0125)
      .addScaledVector(tag2.normal, -0.0036),
    subMidRight,
  ];
  const subCurve = new THREE.CatmullRomCurve3(subPts, true);
  const subWireGeo = new THREE.TubeGeometry(subCurve, 48, 0.0011, 6, true);
  attachSkinWeights(subWireGeo, () => pendantWeights);
  chainMetalParts.push(subWireGeo);

  const numSubBeads = 26;
  for (let i = 0; i < numSubBeads; i++) {
    const pt = subCurve.getPointAt(i / numSubBeads);
    const sb = new THREE.IcosahedronGeometry(0.0017, 0);
    sb.translate(pt.x, pt.y, pt.z);
    attachSkinWeights(sb, () => pendantWeights);
    chainMetalParts.push(sb);
  }

  const claspPos = subCurve.getPointAt(0.88);
  const claspTan = subCurve.getTangentAt(0.88).normalize();
  const claspGeo = new THREE.CylinderGeometry(0.0023, 0.0023, 0.0072, 10);
  const claspQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), claspTan);
  claspGeo.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(claspQuat));
  claspGeo.translate(claspPos.x, claspPos.y, claspPos.z);
  attachSkinWeights(claspGeo, () => pendantWeights);
  chainMetalParts.push(claspGeo);

  return {
    chainMetalParts,
    silencerGeo: mergeSkinnedGeometries(silencerParts),
    photoFaceGeo: mergeSkinnedGeometries(photoFaceParts),
    textFaceGeo: mergeSkinnedGeometries(textFaceParts),
  };
}
