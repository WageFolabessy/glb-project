import * as THREE from 'three';
import { BONE_IDX } from '../../types/avatar';
import { smoothstep } from '../../utils/math';
import { attachSkinWeights, mergeSkinnedGeometries } from '../geometryUtils';

export function createTaperedHairRibbon(
  points: THREE.Vector3[],
  maxHalfW: number,
  maxThick: number,
  segs = 18,
  uOffset = 0,
  uSpan = 0.24
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const curvePts = curve.getPoints(segs);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const profCount = 5;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curvePts[i];
    const tangent = curve.getTangent(t).normalize();

    const radialOut = new THREE.Vector3(p.x, p.y - points[0].y + 0.06, p.z);
    if (radialOut.lengthSq() < 1e-6) radialOut.set(0, 1, 0);
    else radialOut.normalize();
    const binormal = new THREE.Vector3().crossVectors(tangent, radialOut);
    if (binormal.lengthSq() < 1e-4) binormal.set(1, 0, 0);
    else binormal.normalize();
    const normalOut = new THREE.Vector3().crossVectors(binormal, tangent);
    if (normalOut.lengthSq() < 1e-6) normalOut.set(0, 0, 1);
    else normalOut.normalize();

    const rootFade = smoothstep(0.0, 0.16, t);
    const tipFade = 1.0 - smoothstep(0.68, 1.0, t) * 0.88;
    const bodyWave = 0.65 + 0.35 * Math.sin(t * Math.PI);
    const hw = maxHalfW * Math.max(0.06, rootFade * tipFade * bodyWave);
    const th = maxThick * Math.max(0.1, rootFade * tipFade);

    const profileOffsets = [
      { b: -hw, n: -th * 0.35 },
      { b: -hw * 0.5, n: th * 0.85 },
      { b: 0, n: th * 1.1 },
      { b: hw * 0.5, n: th * 0.85 },
      { b: hw, n: -th * 0.35 },
    ];

    for (let k = 0; k < profCount; k++) {
      const po = profileOffsets[k];
      const vx = p.x + binormal.x * po.b + normalOut.x * po.n;
      const vy = p.y + binormal.y * po.b + normalOut.y * po.n;
      const vz = p.z + binormal.z * po.b + normalOut.z * po.n;
      positions.push(vx, vy, vz);
      uvs.push(uOffset + (k / (profCount - 1)) * uSpan, t);
    }
  }

  for (let i = 0; i < segs; i++) {
    for (let k = 0; k < profCount - 1; k++) {
      const a = i * profCount + k;
      const b = a + 1;
      const c = (i + 1) * profCount + k;
      const d = c + 1;
      indices.push(a, c, d);
      indices.push(a, d, b);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

export function buildMergedHairGeometry(
  headCenter: THREE.Vector3,
  volScale: number
): THREE.BufferGeometry | null {
  const parts: THREE.BufferGeometry[] = [];
  const hc = headCenter;

  const shell = new THREE.SphereGeometry(1, 60, 44, -Math.PI / 2, Math.PI * 2);
  const sPos = shell.attributes.position;
  const sUv = shell.attributes.uv;
  for (let i = 0; i < sPos.count; i++) {
    const nx = sPos.getX(i);
    const ny = sPos.getY(i);
    const nz = sPos.getZ(i);

    // Natural open swept-back forehead hairline matching user's portrait (no forward bangs)
    const foreheadLineY =
      0.515 +
      0.036 * Math.cos(nx * 2.5) +
      0.015 * Math.sin(nx * 9.5) -
      Math.abs(nx) * 0.145;
    const backToEarY = -0.94 + 1.06 * smoothstep(-0.18, 0.08, nz);
    const tFront = smoothstep(0.06, 0.48, nz);
    const cutY = backToEarY * (1 - tFront) + foreheadLineY * tFront;
    const coverage = smoothstep(cutY - 0.045, cutY + 0.085, ny);

    const skullRx = 0.077 * (1.02 - Math.max(0, ny - 0.58) * 0.15);
    const skullRy = 0.111;
    const depthMod =
      nz < 0 ? 1.0 + smoothstep(-0.35, 0.2, ny) * 0.07 * smoothstep(0.0, -0.55, nz) : 1.0;
    const skullRz = 0.096 * depthMod;
    const foreheadFill =
      smoothstep(0.14, 0.58, ny) *
      smoothstep(0.94, 0.54, ny) *
      smoothstep(0.15, 0.65, nz) *
      Math.exp(-(nx * nx) / 0.54) *
      0.012;

    let sx = nx * skullRx;
    let sy = ny * skullRy;
    let sz = nz * skullRz + foreheadFill;

    if (coverage < 0.02) {
      sx *= 0.78;
      sy *= 0.78;
      sz *= 0.78;
    } else {
      const outScale = 0.78 + 0.22 * smoothstep(0.02, 0.28, coverage);
      const w1 = 0.5 + 0.5 * Math.sin(nx * 12.0 + ny * 9.0 + nz * 6.5);
      const w2 = 0.5 + 0.5 * Math.cos(ny * 10.5 - nx * 7.5 + nz * 5.5);
      const wave = 0.55 * w1 + 0.45 * w2;

      // Smooth swept-back wavy crown volume above forehead
      const crownLift =
        smoothstep(0.42, 0.88, ny) * smoothstep(-0.2, 0.58, nz) * 0.0115 * volScale;
      const sideBand =
        Math.max(0, Math.abs(nx) - 0.36) *
        smoothstep(0.76, 0.02, ny) *
        smoothstep(-0.94, -0.58, ny);
      const sidePoof = sideBand * 0.025 * volScale;
      const backPoof =
        smoothstep(-0.15, -0.85, nz) *
        smoothstep(0.72, -0.55, ny) *
        smoothstep(-0.96, -0.68, ny) *
        0.022 *
        volScale;
      const shellThick =
        ((0.0085 + 0.0085 * wave) * volScale + crownLift + sidePoof + backPoof) * coverage;

      sx = sx * outScale + nx * shellThick;
      sy = sy * outScale + (ny > 0 ? ny * shellThick * 0.96 : ny * shellThick * 0.24);
      sz = sz * outScale + nz * shellThick;
    }

    sPos.setXYZ(i, hc.x + sx, hc.y + sy, hc.z + sz);
    // Exact integer tiling eliminates the longitudinal seam while matching strand density of ribbons
    sUv.setXY(i, sUv.getX(i) * 3.0, sUv.getY(i) * 2.0);
  }
  shell.computeVertexNormals();
  parts.push(shell);

  // Closely overlapping swept-back hairline & crown waves hugging the skull shell seamlessly
  const sweptCrownSpecs = [
    { f: -0.82, lift: 0.0035, sweepX: -0.014, endZ: -0.024 },
    { f: -0.66, lift: 0.0045, sweepX: -0.011, endZ: -0.038 },
    { f: -0.5, lift: 0.0055, sweepX: -0.008, endZ: -0.048 },
    { f: -0.34, lift: 0.0062, sweepX: -0.005, endZ: -0.056 },
    { f: -0.18, lift: 0.0068, sweepX: -0.002, endZ: -0.062 },
    { f: 0.0, lift: 0.0072, sweepX: 0.001, endZ: -0.064 },
    { f: 0.18, lift: 0.0068, sweepX: 0.004, endZ: -0.062 },
    { f: 0.34, lift: 0.0062, sweepX: 0.006, endZ: -0.056 },
    { f: 0.5, lift: 0.0055, sweepX: 0.009, endZ: -0.048 },
    { f: 0.66, lift: 0.0045, sweepX: 0.012, endZ: -0.038 },
    { f: 0.82, lift: 0.0035, sweepX: 0.015, endZ: -0.024 },
  ];
  sweptCrownSpecs.forEach((sc, idx) => {
    const f = sc.f;
    const zCurve = Math.sqrt(Math.max(0.24, 1.0 - f * f * 0.66));
    const waveX = (idx % 2 === 0 ? 1 : -1) * 0.0032;
    const rootY = 0.059 + (1 - Math.abs(f)) * 0.008;
    const pts = [
      // Root tucked cleanly inside the hairline shell so there is no gap or ridge step
      new THREE.Vector3(hc.x + f * 0.054, hc.y + rootY - 0.005, hc.z + 0.075 * zCurve),
      new THREE.Vector3(
        hc.x + f * 0.06 + waveX,
        hc.y + rootY + 0.02 + sc.lift * 0.6 * volScale,
        hc.z + 0.067 * zCurve
      ),
      new THREE.Vector3(
        hc.x + f * 0.067 + sc.sweepX * 0.55 - waveX * 0.5,
        hc.y + 0.104 + sc.lift * volScale - Math.abs(f) * 0.019,
        hc.z + 0.016 * zCurve
      ),
      new THREE.Vector3(
        hc.x + f * 0.073 + sc.sweepX,
        hc.y + 0.088 - Math.abs(f) * 0.028,
        hc.z + sc.endZ
      ),
    ];
    const halfW = 0.0185 * (0.92 + 0.08 * volScale);
    parts.push(createTaperedHairRibbon(pts, halfW, 0.0048, 16, idx * 0.11, 0.24));
  });

  // Layered wavy-curly side volume (inner base + outer tousled curls flaring past ears & jaw)
  [-1, 1].forEach((side, sideIdx) => {
    // Inner grounding layer seated close to temples/ears
    for (let k = 0; k < 6; k++) {
      const t = k / 5;
      const zOff = 0.016 - t * 0.096;
      const flare = (0.014 + Math.sin(t * Math.PI) * 0.016) * volScale;
      const waveZ = (k % 2 === 0 ? 1 : -1) * 0.0085;
      const flipTipX = (0.012 + (k % 2) * 0.007) * volScale;
      const pts = [
        new THREE.Vector3(hc.x + side * 0.058, hc.y + 0.062 - t * 0.012, hc.z + zOff + 0.004),
        new THREE.Vector3(
          hc.x + side * (0.084 + flare * 0.68),
          hc.y + 0.014 - t * 0.014,
          hc.z + zOff - 0.01 + waveZ
        ),
        new THREE.Vector3(
          hc.x + side * (0.093 + flare),
          hc.y - 0.036 - t * 0.01,
          hc.z + zOff - 0.022 - waveZ
        ),
        new THREE.Vector3(
          hc.x + side * (0.084 + flare * 0.72),
          hc.y - 0.078 - t * 0.008,
          hc.z + zOff - 0.028 + waveZ * 0.45
        ),
        new THREE.Vector3(
          hc.x + side * (0.082 + flare * 0.55 + flipTipX),
          hc.y - 0.106 - t * 0.006,
          hc.z + zOff - 0.024
        ),
      ];
      const halfW = 0.0175 * (0.9 + 0.1 * volScale);
      parts.push(
        createTaperedHairRibbon(pts, halfW, 0.0052, 18, sideIdx * 0.43 + k * 0.16, 0.26)
      );
    }

    // Outer loose wavy/curly accent strands framing ears & lower neck silhouette (like photos 1-3)
    for (let c = 0; c < 3; c++) {
      const tc = c / 2;
      const zOff = 0.002 - tc * 0.056;
      const curlWave = (c % 2 === 0 ? 1 : -1) * 0.011;
      const pts = [
        new THREE.Vector3(hc.x + side * 0.062, hc.y + 0.052 - tc * 0.01, hc.z + zOff),
        new THREE.Vector3(
          hc.x + side * (0.092 + 0.016 * volScale),
          hc.y + 0.002 - tc * 0.012,
          hc.z + zOff - 0.008 + curlWave
        ),
        new THREE.Vector3(
          hc.x + side * (0.099 + 0.022 * volScale),
          hc.y - 0.048 - tc * 0.008,
          hc.z + zOff - 0.018 - curlWave
        ),
        new THREE.Vector3(
          hc.x + side * (0.096 + 0.024 * volScale),
          hc.y - 0.096 - tc * 0.006,
          hc.z + zOff - 0.016 + curlWave * 0.6
        ),
      ];
      const halfW = 0.012 * (0.9 + 0.1 * volScale);
      parts.push(
        createTaperedHairRibbon(pts, halfW, 0.0038, 16, sideIdx * 0.29 + c * 0.23, 0.22)
      );
    }
  });

  const napeLens = [-0.096, -0.108, -0.102, -0.114, -0.104, -0.11, -0.098, -0.105, -0.095];
  for (let i = 0; i < napeLens.length; i++) {
    const f = (i / (napeLens.length - 1)) * 2 - 1;
    const x = f * 0.068;
    const out = (0.011 + 0.008 * volScale) * Math.cos(f * 1.05);
    const curlX = Math.sin(i * 1.9) * 0.0065;
    const pts = [
      new THREE.Vector3(hc.x + x * 0.8, hc.y + 0.058, hc.z - 0.074),
      new THREE.Vector3(hc.x + x * 1.0 + curlX, hc.y + 0.004, hc.z - 0.106 - out),
      new THREE.Vector3(hc.x + x * 1.04 - curlX, hc.y - 0.048, hc.z - 0.1 - out),
      new THREE.Vector3(hc.x + x * 0.94 + curlX * 0.5, hc.y + napeLens[i], hc.z - 0.088 - out * 0.4),
    ];
    const halfW = 0.0165 * (0.9 + 0.1 * volScale);
    parts.push(createTaperedHairRibbon(pts, halfW, 0.0048, 16, 0.08 + i * 0.13, 0.25));
  }

  for (const p of parts) {
    attachSkinWeights(p, (_x, y) => {
      const tHead = smoothstep(hc.y - 0.135, hc.y - 0.055, y);
      return [
        [BONE_IDX.Head, 0.38 + 0.62 * tHead],
        [BONE_IDX.Neck, 0.62 * (1 - tHead)],
      ];
    });
  }

  return mergeSkinnedGeometries(parts);
}
