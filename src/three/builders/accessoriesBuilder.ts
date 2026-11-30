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
}

export interface ShoeSurfaceSample {
  point: THREE.Vector3;
  normal: THREE.Vector3;
}

/**
 * Samples the exact front instep surface point and outward normal on the Chuck 70
 * canvas upper loft so tongue, eyelets, and shoelaces sit flush with zero floating gap.
 */
export function sampleShoeUpperFrontSurface(
  rings: ReadonlyArray<ShoeUpperRingSpec>,
  fx: number,
  y: number,
  relX: number
): ShoeSurfaceSample {
  const samplePointOnly = (sy: number, sdx: number): THREE.Vector3 => {
    const first = rings[0];
    const last = rings[rings.length - 1];
    const clampedY = Math.min(Math.max(sy, first.y), last.y);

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
    const cz = r0.z + (r1.z - r0.z) * t;
    const rx = r0.rx + (r1.rx - r0.rx) * t;
    const rz = r0.rz + (r1.rz - r0.rz) * t;

    const ux = Math.min(Math.max(sdx / Math.max(rx, 1e-5), -0.96), 0.96);
    const uz = Math.sqrt(Math.max(0, 1 - ux * ux));
    return new THREE.Vector3(fx + ux * rx, clampedY, cz + rz * uz);
  };

  const point = samplePointOnly(y, relX);
  const epsX = 0.0015;
  const epsY = 0.0015;
  const pXm = samplePointOnly(y, relX - epsX);
  const pXp = samplePointOnly(y, relX + epsX);
  const pYm = samplePointOnly(y - epsY, relX);
  const pYp = samplePointOnly(y + epsY, relX);

  const tx = pXp.sub(pXm);
  const ty = pYp.sub(pYm);
  const normal = new THREE.Vector3().crossVectors(tx, ty);
  if (normal.lengthSq() < 1e-10) {
    normal.set(0, 0.72, 0.69);
  }
  normal.normalize();
  if (normal.z < 0) normal.negate();

  return { point, normal };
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

    const soleShapeFn = (_theta: number, _v: number, _sinT: number, cosT: number) => {
      const taperHeel = cosT > 0 ? 1.0 - cosT * 0.17 : 1.0;
      const almondToe = cosT < 0 ? 1.0 - Math.pow(-cosT, 3) * 0.05 : 1.0;
      return { rxMul: taperHeel * almondToe, rzMul: 1.0, radialAdd: 0 };
    };
    const soleRings = [
      { y: 0.0, rx: 0.0395, rz: 0.114, z: 0.061 },
      { y: 0.004, rx: 0.0415, rz: 0.117, z: 0.061 },
      { y: 0.021, rx: 0.0415, rz: 0.117, z: 0.061 },
      { y: 0.025, rx: 0.0402, rz: 0.115, z: 0.061 },
    ].map((sr) => ({
      center: new THREE.Vector3(fx, sr.y, sr.z),
      rx: sr.rx,
      rz: sr.rz,
      shapeFn: soleShapeFn,
    }));
    const soleGeo = createOrganicLoft(soleRings, 30, { capBottom: true, capTop: true });
    // Map midsole wall onto lower canvas half (CanvasTexture flipY=true: v=0 -> bottom, v=0.49 -> wall top)
    remapUVsToRect(soleGeo, 0.0, 1.0, 0.02, 0.49);
    attachSkinWeights(soleGeo, footWeightFn);
    soleParts.push(soleGeo);

    const bumperRings = [
      { y: 0.004, rx: 0.0418, rz: 0.118, z: 0.061 },
      { y: 0.014, rx: 0.0424, rz: 0.1188, z: 0.061 },
      { y: 0.023, rx: 0.0412, rz: 0.1168, z: 0.061 },
    ].map((br) => ({
      center: new THREE.Vector3(fx, br.y, br.z),
      rx: br.rx,
      rz: br.rz,
      shapeFn: soleShapeFn,
    }));
    const bumperGeo = createOrganicLoft(bumperRings, 14, {
      arcStart: Math.PI * 0.72,
      arcLength: Math.PI * 0.56,
    });
    // Align front rubber toe bumper directly onto the diamond-knurled region of shoeSoleTexture
    remapUVsToRect(bumperGeo, 0.3, 0.7, 0.05, 0.38);
    attachSkinWeights(bumperGeo, footWeightFn);
    soleParts.push(bumperGeo);

    const rSegs = 8;
    const aSegs = 18;
    const tcStride = aSegs + 1;
    const tcPos: number[] = [];
    const tcUv: number[] = [];
    const tcIdx: number[] = [];
    for (let ir = 0; ir <= rSegs; ir++) {
      const rf = ir / rSegs;
      for (let ia = 0; ia <= aSegs; ia++) {
        const af = ia / aSegs;
        const ang = (af - 0.5) * Math.PI;
        const cosA = Math.cos(ang);
        const sinA = Math.sin(ang);
        const x = fx + sinA * 0.0396 * Math.pow(rf, 0.86);
        const z = 0.114 + cosA * 0.0615 * rf;
        const domeProfile = Math.cos(rf * Math.PI * 0.5);
        const archH = 0.0195 * Math.pow(Math.max(0, domeProfile), 0.84);
        const y = 0.0235 + archH;
        tcPos.push(x, y, z);
        tcUv.push(af, rf);
      }
    }
    for (let ir = 0; ir < rSegs; ir++) {
      for (let ia = 0; ia < aSegs; ia++) {
        const a = ir * tcStride + ia;
        const b = a + 1;
        const c = (ir + 1) * tcStride + ia;
        const d = c + 1;
        tcIdx.push(a, c, d, a, d, b);
      }
    }
    const toeCapGeo = new THREE.BufferGeometry();
    toeCapGeo.setAttribute('position', new THREE.Float32BufferAttribute(tcPos, 3));
    toeCapGeo.setAttribute('uv', new THREE.Float32BufferAttribute(tcUv, 2));
    toeCapGeo.setIndex(tcIdx);
    toeCapGeo.computeVertexNormals();
    // Map smooth glossy rubber toe cap onto clean upper half of shoeSoleTexture (v in [0.55, 0.96])
    remapUVsToRect(toeCapGeo, 0.06, 0.94, 0.55, 0.96);
    attachSkinWeights(toeCapGeo, footWeightFn);
    soleParts.push(toeCapGeo);

    const upperOuterSpecs: ShoeUpperRingSpec[] = [
      { y: 0.023, rx: 0.0394, rz: 0.095, z: 0.044 },
      { y: 0.037, rx: 0.0388, rz: 0.087, z: 0.036 },
      { y: 0.051, rx: 0.0382, rz: 0.075, z: 0.024 },
      { y: 0.066, rx: 0.0385 * wFactor, rz: 0.061, z: 0.011 },
      { y: 0.082, rx: 0.0394 * wFactor, rz: 0.049 * wFactor, z: -0.002 },
      { y: 0.096, rx: 0.0402 * wFactor, rz: 0.044 * wFactor, z: -0.005 },
    ];
    const upperRings = [
      ...upperOuterSpecs,
      { y: 0.094, rx: 0.0352 * wFactor, rz: 0.0385 * wFactor, z: -0.005 },
    ].map((ur) => ({
      center: new THREE.Vector3(fx, ur.y, ur.z),
      rx: ur.rx,
      rz: ur.rz,
      shapeFn: (_theta: number, _v: number, _sinT: number, cosT: number) => {
        const heelNarrow = cosT > 0 ? 1.0 - cosT * 0.08 : 1.0;
        return { rxMul: heelNarrow, rzMul: 1.0, radialAdd: 0 };
      },
    }));
    const upperGeo = createOrganicLoft(upperRings, 28);
    attachSkinWeights(upperGeo, footWeightFn);
    upperParts.push(upperGeo);

    // Build tongue strictly hugging the exact curved front surface of upperGeo (zero air gap)
    const tongueMinY = 0.0415;
    const tongueMaxY = 0.095;
    const tgSegU = 10;
    const tgSegV = 12;
    const tgStride = tgSegU + 1;
    const tgPos: number[] = [];
    const tgUv: number[] = [];
    const tgIdx: number[] = [];
    for (let iv = 0; iv <= tgSegV; iv++) {
      const tv = iv / tgSegV;
      const y = tongueMinY + tv * (tongueMaxY - tongueMinY);
      const halfW = 0.0155 + tv * 0.0042;
      const tipRoll = smoothstep(0.88, 1.0, tv) * 0.0007;
      for (let iu = 0; iu <= tgSegU; iu++) {
        const tu = iu / tgSegU;
        const su = tu * 2 - 1;
        const surf = sampleShoeUpperFrontSurface(upperOuterSpecs, fx, y, su * halfW);
        // Slightly raised canvas tongue layer (1.3mm center tapering to 0.35mm at eyestay edges)
        const lift = 0.00035 + (1 - su * su) * 0.00095 - tipRoll;
        const p = surf.point.addScaledVector(surf.normal, lift);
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
    // Map tongue onto clean center canvas weave zone without side quarter-stitch arcs
    remapUVsToRect(tongueGeo, 0.36, 0.64, 0.2, 0.78);
    attachSkinWeights(tongueGeo, footWeightFn);
    upperParts.push(tongueGeo);

    // 5 pairs of metal eyelets riveted directly onto the upper canvas surface
    const eyeletTs = [0.1, 0.285, 0.47, 0.655, 0.84];
    const eyeletAnchors: Array<{ y: number; halfW: number }> = [];

    eyeletTs.forEach((tv) => {
      const y = tongueMinY + tv * (tongueMaxY - tongueMinY);
      const halfW = 0.0145 + tv * 0.004;
      eyeletAnchors.push({ y, halfW });

      [-1, 1].forEach((es) => {
        const surf = sampleShoeUpperFrontSurface(upperOuterSpecs, fx, y, es * halfW);
        const ePos = surf.point.clone().addScaledVector(surf.normal, 0.00075);
        const ring = new THREE.TorusGeometry(0.0023, 0.00072, 6, 12);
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

    // Surface-conforming shoelace generator: samples 9 points along the curved instep surface
    function addSurfaceHuggingLace(
      yA: number,
      dxA: number,
      yB: number,
      dxB: number,
      isOverStrand: boolean,
      radius = 0.00145
    ) {
      const pts: THREE.Vector3[] = [];
      const steps = 8;
      const midLift = isOverStrand ? 0.00335 : 0.0022;
      const endLift = 0.0009;
      for (let s = 0; s <= steps; s++) {
        const u = s / steps;
        const y = yA + (yB - yA) * u;
        const dx = dxA + (dxB - dxA) * u;
        const surf = sampleShoeUpperFrontSurface(upperOuterSpecs, fx, y, dx);
        const arch = Math.sin(u * Math.PI);
        const lift = endLift + (midLift - endLift) * arch;
        pts.push(surf.point.clone().addScaledVector(surf.normal, lift));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const tube = new THREE.TubeGeometry(curve, 12, radius, 6, false);
      attachSkinWeights(tube, footWeightFn);
      laceParts.push(tube);
    }

    // Bottom horizontal lace bar right above rubber toe cap
    addSurfaceHuggingLace(
      eyeletAnchors[0].y,
      -eyeletAnchors[0].halfW,
      eyeletAnchors[0].y,
      eyeletAnchors[0].halfW,
      false,
      0.00155
    );

    // Crisscross cotton laces hugging the arched tongue contour
    for (let e = 0; e < eyeletAnchors.length - 1; e++) {
      const a0 = eyeletAnchors[e];
      const a1 = eyeletAnchors[e + 1];
      addSurfaceHuggingLace(a0.y, -a0.halfW, a1.y, a1.halfW, false, 0.00145);
      addSurfaceHuggingLace(a0.y, a0.halfW, a1.y, -a1.halfW, true, 0.00145);
    }

    // Top knot & tucked bow loops seated flush on upper instep collar
    const topAnchor = eyeletAnchors[eyeletAnchors.length - 1];
    const knotY = topAnchor.y + 0.0015;
    const knotSurf = sampleShoeUpperFrontSurface(upperOuterSpecs, fx, knotY, 0);
    const knotCenter = knotSurf.point.clone().addScaledVector(knotSurf.normal, 0.0028);
    const knotGeo = new THREE.SphereGeometry(0.0031, 8, 6);
    knotGeo.scale(1.35, 0.72, 0.88);
    const knotQuat = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      knotSurf.normal
    );
    knotGeo.applyMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(knotQuat));
    knotGeo.translate(knotCenter.x, knotCenter.y, knotCenter.z);
    attachSkinWeights(knotGeo, footWeightFn);
    laceParts.push(knotGeo);

    [-1, 1].forEach((bSide) => {
      const loopSamples: Array<[number, number, number]> = [
        [knotY, 0, 0.0026],
        [knotY + 0.0035, bSide * 0.0075, 0.0034],
        [knotY + 0.0012, bSide * 0.0135, 0.0024],
        [knotY - 0.003, bSide * 0.0082, 0.0022],
        [knotY - 0.0004, bSide * 0.0012, 0.0024],
      ];
      const loopPts = loopSamples.map(([ly, ldx, llift]) => {
        const s = sampleShoeUpperFrontSurface(upperOuterSpecs, fx, ly, ldx);
        return s.point.clone().addScaledVector(s.normal, llift);
      });
      const loopCurve = new THREE.CatmullRomCurve3(loopPts);
      const loopTube = new THREE.TubeGeometry(loopCurve, 12, 0.00125, 6, false);
      attachSkinWeights(loopTube, footWeightFn);
      laceParts.push(loopTube);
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
