import * as THREE from 'three';
import { clamp } from '../utils/math';

export type SkinWeightPair = [number, number];
export type SkinWeightFn = (x: number, y: number, z: number, vertIdx: number) => SkinWeightPair[];

export interface LoftShapeMod {
  rxMul?: number;
  rzMul?: number;
  radialAdd?: number;
}

export interface OrganicLoftRing {
  center: THREE.Vector3;
  right?: THREE.Vector3;
  fwd?: THREE.Vector3;
  rx: number;
  rz: number;
  shapeFn?: (theta: number, v: number, sinT: number, cosT: number) => number | LoftShapeMod;
}

export interface OrganicLoftOptions {
  arcStart?: number;
  arcLength?: number;
  capBottom?: boolean;
  capTop?: boolean;
  uOffset?: number;
}

/**
 * Memberikan bobot skinning (skinIndex & skinWeight) pada BufferGeometry
 * melalui fungsi pemetaan bobot anatomis per-vertex.
 * Menjamin total 4 bobot = 1.0000 dan indeks valid (0..21).
 */
export function attachSkinWeights(
  geom: THREE.BufferGeometry,
  weightFn: SkinWeightFn
): THREE.BufferGeometry {
  const pos = geom.attributes.position;
  const count = pos.count;
  const skinIndices = new Uint16Array(count * 4);
  const skinWeights = new Float32Array(count * 4);

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const pairs = (weightFn(x, y, z, i) || [[0, 1.0]]).slice();
    pairs.sort((a, b) => b[1] - a[1]);
    const top = pairs.slice(0, 4).filter((p) => p[1] > 0.0001);
    if (top.length === 0) top.push([0, 1.0]);

    let sum = 0;
    for (let k = 0; k < top.length; k++) sum += top[k][1];
    if (sum <= 0) {
      top[0] = [0, 1.0];
      sum = 1.0;
    }

    for (let k = 0; k < 4; k++) {
      if (k < top.length) {
        skinIndices[i * 4 + k] = top[k][0];
        skinWeights[i * 4 + k] = top[k][1] / sum;
      } else {
        skinIndices[i * 4 + k] = 0;
        skinWeights[i * 4 + k] = 0;
      }
    }
  }

  geom.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geom.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  return geom;
}

/**
 * Menggabungkan banyak BufferGeometry (yang sudah memiliki position, normal, uv, skinIndex, skinWeight)
 * menjadi SATU BufferGeometry bersih agar struktur node .glb sangat ringkas dan seimbang.
 */
export function mergeSkinnedGeometries(
  geoms: Array<THREE.BufferGeometry | null | undefined>
): THREE.BufferGeometry | null {
  const valid = geoms.filter(
    (g): g is THREE.BufferGeometry =>
      Boolean(g && g.attributes && g.attributes.position && g.attributes.position.count > 0)
  );
  if (valid.length === 0) return null;

  let totalVerts = 0;
  let totalIndices = 0;

  for (const g of valid) {
    if (!g.attributes.normal) g.computeVertexNormals();
    const vCount = g.attributes.position.count;
    totalVerts += vCount;
    totalIndices += g.index ? g.index.count : vCount;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const skinIndices = new Uint16Array(totalVerts * 4);
  const skinWeights = new Float32Array(totalVerts * 4);
  const useUint32 = totalVerts > 65535;
  const indices = useUint32 ? new Uint32Array(totalIndices) : new Uint16Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;

  for (const g of valid) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    const si = g.attributes.skinIndex;
    const sw = g.attributes.skinWeight;
    const vCount = pos.count;

    for (let i = 0; i < vCount; i++) {
      const vi3 = (vOffset + i) * 3;
      const vi2 = (vOffset + i) * 2;
      const vi4 = (vOffset + i) * 4;

      positions[vi3] = pos.getX(i);
      positions[vi3 + 1] = pos.getY(i);
      positions[vi3 + 2] = pos.getZ(i);

      normals[vi3] = norm.getX(i);
      normals[vi3 + 1] = norm.getY(i);
      normals[vi3 + 2] = norm.getZ(i);

      uvs[vi2] = uv ? uv.getX(i) : 0.5;
      uvs[vi2 + 1] = uv ? uv.getY(i) : 0.5;

      if (si && sw) {
        skinIndices[vi4] = si.getX(i);
        skinIndices[vi4 + 1] = si.getY(i);
        skinIndices[vi4 + 2] = si.getZ(i);
        skinIndices[vi4 + 3] = si.getW(i);

        skinWeights[vi4] = sw.getX(i);
        skinWeights[vi4 + 1] = sw.getY(i);
        skinWeights[vi4 + 2] = sw.getZ(i);
        skinWeights[vi4 + 3] = sw.getW(i);
      } else {
        skinIndices[vi4] = 0;
        skinWeights[vi4] = 1.0;
      }
    }

    if (g.index) {
      const idx = g.index;
      for (let k = 0; k < idx.count; k++) {
        indices[iOffset + k] = idx.getX(k) + vOffset;
      }
      iOffset += idx.count;
    } else {
      for (let k = 0; k < vCount; k++) {
        indices[iOffset + k] = vOffset + k;
      }
      iOffset += vCount;
    }

    vOffset += vCount;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  merged.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

/**
 * Remaps UV coordinates of a sub-geometry into a clean sub-rectangle.
 */
export function remapUVsToRect(
  geom: THREE.BufferGeometry,
  uMin: number,
  uMax: number,
  vMin: number,
  vMax: number
): THREE.BufferGeometry {
  const uv = geom.attributes.uv;
  if (!uv) return geom;
  const uSpan = uMax - uMin;
  const vSpan = vMax - vMin;
  for (let i = 0; i < uv.count; i++) {
    const u = clamp(uv.getX(i), 0, 1);
    const v = clamp(uv.getY(i), 0, 1);
    uv.setXY(i, uMin + u * uSpan, vMin + v * vSpan);
  }
  uv.needsUpdate = true;
  return geom;
}

/**
 * Generator lofting organik kontinu untuk membentuk permukaan anatomis halus.
 */
export function createOrganicLoft(
  rings: OrganicLoftRing[],
  radialSegs = 28,
  options: OrganicLoftOptions = {}
): THREE.BufferGeometry {
  const {
    arcStart = 0,
    arcLength = Math.PI * 2,
    capBottom = false,
    capTop = false,
    uOffset = 0,
  } = options;

  const isClosedArc = Math.abs(arcLength - Math.PI * 2) < 0.001;
  const ringCount = rings.length;
  const vertsPerRing = radialSegs + 1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < ringCount; r++) {
    const ring = rings[r];
    const v = r / Math.max(1, ringCount - 1);
    const center = ring.center;
    const right = ring.right || new THREE.Vector3(1, 0, 0);
    const fwd = ring.fwd || new THREE.Vector3(0, 0, 1);

    for (let s = 0; s <= radialSegs; s++) {
      const frac = s / radialSegs;
      const theta = arcStart + frac * arcLength;
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      let rx = ring.rx;
      let rz = ring.rz;
      let offsetR = 0;
      if (ring.shapeFn) {
        const mod = ring.shapeFn(theta, v, sinT, cosT);
        if (typeof mod === 'number') {
          rx *= mod;
          rz *= mod;
        } else if (mod) {
          rx *= mod.rxMul || 1;
          rz *= mod.rzMul || 1;
          offsetR = mod.radialAdd || 0;
        }
      }

      const localX = -sinT * (rx + offsetR);
      const localZ = -cosT * (rz + offsetR);

      const px = center.x + right.x * localX + fwd.x * localZ;
      const py = center.y + right.y * localX + fwd.y * localZ;
      const pz = center.z + right.z * localX + fwd.z * localZ;

      positions.push(px, py, pz);
      uvs.push(frac + uOffset, v);
    }
  }

  const loftDir = rings[ringCount - 1].center.clone().sub(rings[0].center);
  const right0 = rings[0].right || new THREE.Vector3(1, 0, 0);
  const fwd0 = rings[0].fwd || new THREE.Vector3(0, 0, 1);
  const flipWinding = new THREE.Vector3().crossVectors(right0, loftDir).dot(fwd0) < 0;

  for (let r = 0; r < ringCount - 1; r++) {
    for (let s = 0; s < radialSegs; s++) {
      const a = r * vertsPerRing + s;
      const b = a + 1;
      const c = (r + 1) * vertsPerRing + s;
      const d = c + 1;
      if (flipWinding) {
        indices.push(a, d, b);
        indices.push(a, c, d);
      } else {
        indices.push(a, b, d);
        indices.push(a, d, c);
      }
    }
  }

  if (capBottom && isClosedArc) {
    const cIdx = positions.length / 3;
    const c0 = rings[0].center;
    positions.push(c0.x, c0.y, c0.z);
    uvs.push(0.5, 0);
    for (let s = 0; s < radialSegs; s++) {
      if (flipWinding) indices.push(cIdx, s, s + 1);
      else indices.push(cIdx, s + 1, s);
    }
  }
  if (capTop && isClosedArc) {
    const cIdx = positions.length / 3;
    const cN = rings[ringCount - 1].center;
    positions.push(cN.x, cN.y, cN.z);
    uvs.push(0.5, 1);
    const base = (ringCount - 1) * vertsPerRing;
    for (let s = 0; s < radialSegs; s++) {
      if (flipWinding) indices.push(cIdx, base + s + 1, base + s);
      else indices.push(cIdx, base + s, base + s + 1);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  if (isClosedArc) {
    const nAttr = geom.attributes.normal;
    for (let r = 0; r < ringCount; r++) {
      const i0 = r * vertsPerRing;
      const i1 = i0 + radialSegs;
      const nx = nAttr.getX(i0) + nAttr.getX(i1);
      const ny = nAttr.getY(i0) + nAttr.getY(i1);
      const nz = nAttr.getZ(i0) + nAttr.getZ(i1);
      const len = Math.hypot(nx, ny, nz) || 1;
      nAttr.setXYZ(i0, nx / len, ny / len, nz / len);
      nAttr.setXYZ(i1, nx / len, ny / len, nz / len);
    }
    nAttr.needsUpdate = true;
  }
  return geom;
}

export function disposeObjectTree(rootObj: THREE.Object3D): void {
  rootObj.traverse((child) => {
    if (
      child instanceof THREE.Mesh ||
      child instanceof THREE.LineSegments ||
      child instanceof THREE.Sprite
    ) {
      if (child.geometry) child.geometry.dispose();
      const mat = child.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m && m.dispose());
      } else if (mat) {
        if (child instanceof THREE.Sprite && mat.map) {
          mat.map.dispose();
        }
        mat.dispose();
      }
    }
  });
  while (rootObj.children.length > 0) {
    rootObj.remove(rootObj.children[0]);
  }
}
