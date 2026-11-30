import * as THREE from 'three';
import { MORPH_TARGET_NAMES, type AvatarState, type MorphTargetName, type RigData } from '../types/avatar';
import { clamp } from '../utils/math';
import { buildGltfAnimationClipsData } from './animations';
import { getPoseTargets } from './skeleton';

interface GltfBufferView {
  buffer: number;
  byteOffset: number;
  byteLength: number;
  target?: number;
}

interface GltfAccessor {
  bufferView: number;
  componentType: number;
  count: number;
  type: 'SCALAR' | 'VEC2' | 'VEC3' | 'VEC4' | 'MAT4';
  min?: number[];
  max?: number[];
}

interface GltfPbrMetallicRoughness {
  metallicFactor: number;
  roughnessFactor: number;
  baseColorTexture?: { index: number };
  metallicRoughnessTexture?: { index: number };
  baseColorFactor: [number, number, number, number];
}

interface GltfMaterial {
  name: string;
  pbrMetallicRoughness: GltfPbrMetallicRoughness;
  normalTexture?: { index: number; scale?: number };
  doubleSided?: boolean;
}

interface GltfImage {
  bufferView: number;
  mimeType: string;
  name: string;
}

interface GltfTexture {
  sampler: number;
  source: number;
}

interface GltfNode {
  name: string;
  children?: number[];
  translation?: [number, number, number];
  rotation?: [number, number, number, number];
  mesh?: number;
  skin?: number;
}

interface GltfPrimitive {
  attributes: {
    POSITION: number;
    NORMAL: number;
    TEXCOORD_0: number;
    JOINTS_0: number;
    WEIGHTS_0: number;
  };
  indices: number;
  material: number;
  mode: number;
  targets?: Array<{ POSITION: number }>;
  extras?: { targetNames: string[] };
}

interface GltfMesh {
  name: string;
  primitives: GltfPrimitive[];
  weights?: number[];
  extras?: { targetNames: string[] };
}

interface GltfAnimationSampler {
  input: number;
  interpolation: 'LINEAR';
  output: number;
}

interface GltfAnimationChannel {
  sampler: number;
  target: {
    node: number;
    path: 'translation' | 'rotation' | 'weights';
  };
}

interface GltfAnimation {
  name: string;
  channels: GltfAnimationChannel[];
  samplers: GltfAnimationSampler[];
}

export async function canvasToPngUint8Array(canvasEl: HTMLCanvasElement): Promise<Uint8Array> {
  if (typeof canvasEl.toBlob === 'function') {
    const blob = await new Promise<Blob | null>((resolve) => canvasEl.toBlob(resolve, 'image/png'));
    if (blob) {
      const ab = await blob.arrayBuffer();
      return new Uint8Array(ab);
    }
  }
  const dataUrl = canvasEl.toDataURL('image/png');
  const binStr = atob(dataUrl.split(',')[1] ?? '');
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return bytes;
}

/**
 * Exporter Binary glTF 2.0 (.glb): 22 Tulang Skins + 5 Shape Keys + Embedded PNG Textures.
 */
export async function buildRiggedGLBArrayBuffer(
  rig: RigData,
  state: AvatarState
): Promise<ArrayBuffer> {
  const { bones, boneDefs, boneInverses, bindPositions, skinnedMeshes, hRatio } = rig;
  const binChunks: Uint8Array[] = [];
  let byteOffset = 0;

  function appendBufferChunk(typedOrUint8: ArrayBufferView): { byteOffset: number; byteLength: number } {
    const src =
      typedOrUint8 instanceof Uint8Array
        ? typedOrUint8
        : new Uint8Array(typedOrUint8.buffer, typedOrUint8.byteOffset, typedOrUint8.byteLength);
    const alignedLen = (src.byteLength + 3) & ~3;
    const padded = new Uint8Array(alignedLen);
    padded.set(src);
    const start = byteOffset;
    binChunks.push(padded);
    byteOffset += alignedLen;
    return { byteOffset: start, byteLength: src.byteLength };
  }

  const bufferViews: GltfBufferView[] = [];
  const accessors: GltfAccessor[] = [];
  const materials: GltfMaterial[] = [];
  const textures: GltfTexture[] = [];
  const images: GltfImage[] = [];
  const samplers = [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }];

  function addBufferView(byteOff: number, byteLen: number, target?: number): number {
    const bv: GltfBufferView = { buffer: 0, byteOffset: byteOff, byteLength: byteLen };
    if (target !== undefined) bv.target = target;
    bufferViews.push(bv);
    return bufferViews.length - 1;
  }

  function addAccessor(
    bvIdx: number,
    componentType: number,
    count: number,
    type: GltfAccessor['type'],
    minArr?: number[],
    maxArr?: number[]
  ): number {
    const acc: GltfAccessor = { bufferView: bvIdx, componentType, count, type };
    if (minArr) acc.min = minArr;
    if (maxArr) acc.max = maxArr;
    accessors.push(acc);
    return accessors.length - 1;
  }

  const textureCache = new Map<THREE.Texture, number>();
  async function getOrCreateGltfTexture(threeTex: THREE.Texture | null | undefined): Promise<number | undefined> {
    if (!threeTex || !threeTex.image) return undefined;
    const cached = textureCache.get(threeTex);
    if (cached !== undefined) return cached;

    const imgEl = threeTex.image as HTMLCanvasElement;
    if (typeof imgEl.toDataURL !== 'function' && typeof imgEl.toBlob !== 'function') {
      return undefined;
    }

    const pngBytes = await canvasToPngUint8Array(imgEl);
    const imgSpan = appendBufferChunk(pngBytes);
    const bvIdx = addBufferView(imgSpan.byteOffset, imgSpan.byteLength);
    const imgIdx = images.length;
    images.push({
      bufferView: bvIdx,
      mimeType: 'image/png',
      name: imgEl.id || `Tex_${imgIdx}`,
    });
    const texIdx = textures.length;
    textures.push({ sampler: 0, source: imgIdx });
    textureCache.set(threeTex, texIdx);
    return texIdx;
  }

  function buildPackedRoughnessCanvas(threeTex: THREE.Texture): HTMLCanvasElement | null {
    const src = threeTex.image as HTMLCanvasElement | undefined;
    if (!src || !src.width || !src.height) return null;
    const repX = Math.max(1, Math.round(threeTex.repeat?.x || 1));
    const repY = Math.max(1, Math.round(threeTex.repeat?.y || 1));
    const targetW = Math.min(src.width, 512);
    const targetH = Math.min(src.height, 512);
    const out = document.createElement('canvas');
    out.width = targetW;
    out.height = targetH;
    const ctx = out.getContext('2d');
    if (!ctx) return null;

    const tileW = targetW / repX;
    const tileH = targetH / repY;
    for (let ty = 0; ty < repY; ty++) {
      for (let tx = 0; tx < repX; tx++) {
        ctx.drawImage(src, tx * tileW, ty * tileH, tileW, tileH);
      }
    }

    const imgData = ctx.getImageData(0, 0, targetW, targetH);
    const d = imgData.data;
    // glTF 2.0 metallicRoughnessTexture: G = roughness, B = metallic (255 so metallicFactor scales linearly)
    for (let i = 0; i < d.length; i += 4) {
      const roughVal = d[i + 1];
      d[i] = 0;
      d[i + 1] = roughVal;
      d[i + 2] = 255;
      d[i + 3] = 255;
    }
    ctx.putImageData(imgData, 0, 0);
    return out;
  }

  function buildNormalCanvasFromBump(threeTex: THREE.Texture, strength: number): HTMLCanvasElement | null {
    const src = threeTex.image as HTMLCanvasElement | undefined;
    if (!src || !src.width || !src.height) return null;
    const repX = Math.max(1, Math.round(threeTex.repeat?.x || 1));
    const repY = Math.max(1, Math.round(threeTex.repeat?.y || 1));
    const w = Math.min(src.width, 512);
    const h = Math.min(src.height, 512);
    const tmp = document.createElement('canvas');
    tmp.width = w;
    tmp.height = h;
    const tctx = tmp.getContext('2d');
    if (!tctx) return null;

    const tileW = w / repX;
    const tileH = h / repY;
    for (let ty = 0; ty < repY; ty++) {
      for (let tx = 0; tx < repX; tx++) {
        tctx.drawImage(src, tx * tileW, ty * tileH, tileW, tileH);
      }
    }

    const srcData = tctx.getImageData(0, 0, w, h).data;
    const outData = tctx.createImageData(w, h);
    const dst = outData.data;
    const k = clamp(strength, 0.5, 4.5);

    const sampleH = (x: number, y: number): number => {
      const cx = (x + w) % w;
      const cy = (y + h) % h;
      return srcData[(cy * w + cx) * 4] / 255;
    };

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const tl = sampleH(x - 1, y - 1);
        const t = sampleH(x, y - 1);
        const tr = sampleH(x + 1, y - 1);
        const l = sampleH(x - 1, y);
        const r = sampleH(x + 1, y);
        const bl = sampleH(x - 1, y + 1);
        const b = sampleH(x, y + 1);
        const br = sampleH(x + 1, y + 1);

        const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * k;
        const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * k;
        const invLen = 1 / Math.hypot(dX, dY, 1);

        const nx = -dX * invLen;
        const ny = -dY * invLen;
        const nz = invLen;

        const idx = (y * w + x) * 4;
        dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
        dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
        dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        dst[idx + 3] = 255;
      }
    }
    tctx.putImageData(outData, 0, 0);
    return tmp;
  }

  const derivedTexCache = new Map<string, number>();
  async function embedCanvasTexture(cacheKey: string, canvasEl: HTMLCanvasElement, label: string): Promise<number> {
    const cached = derivedTexCache.get(cacheKey);
    if (cached !== undefined) return cached;
    const pngBytes = await canvasToPngUint8Array(canvasEl);
    const imgSpan = appendBufferChunk(pngBytes);
    const bvIdx = addBufferView(imgSpan.byteOffset, imgSpan.byteLength);
    const imgIdx = images.length;
    images.push({
      bufferView: bvIdx,
      mimeType: 'image/png',
      name: label,
    });
    const texIdx = textures.length;
    textures.push({ sampler: 0, source: imgIdx });
    derivedTexCache.set(cacheKey, texIdx);
    return texIdx;
  }

  const matCache = new Map<THREE.Material, number>();
  async function getOrCreateGltfMaterial(threeMat: THREE.Material): Promise<number> {
    const cached = matCache.get(threeMat);
    if (cached !== undefined) return cached;

    const stdMat = threeMat as THREE.MeshStandardMaterial;
    const exportRoughness =
      typeof stdMat.userData?.exportRoughness === 'number'
        ? stdMat.userData.exportRoughness
        : (stdMat.roughness ?? 0.65);

    const pbr: GltfPbrMetallicRoughness = {
      metallicFactor: clamp(stdMat.metalness ?? 0.0, 0, 1),
      roughnessFactor: clamp(stdMat.roughnessMap ? (stdMat.roughness ?? 1.0) : exportRoughness, 0, 1),
      baseColorFactor: [0.8, 0.8, 0.8, 1.0],
    };

    if (stdMat.map) {
      const texIdx = await getOrCreateGltfTexture(stdMat.map);
      if (texIdx !== undefined) {
        pbr.baseColorTexture = { index: texIdx };
      }
      pbr.baseColorFactor = [1, 1, 1, 1];
    } else if (stdMat.color) {
      const c = stdMat.color;
      pbr.baseColorFactor = [c.r, c.g, c.b, 1.0];
    }

    if (stdMat.roughnessMap) {
      const mrKey = `mr_${stdMat.roughnessMap.uuid}`;
      const cachedMr = derivedTexCache.get(mrKey);
      if (cachedMr !== undefined) {
        pbr.metallicRoughnessTexture = { index: cachedMr };
      } else {
        const mrCanvas = buildPackedRoughnessCanvas(stdMat.roughnessMap);
        if (mrCanvas) {
          const mrIdx = await embedCanvasTexture(mrKey, mrCanvas, `${stdMat.name || 'Mat'}_MR`);
          pbr.metallicRoughnessTexture = { index: mrIdx };
        } else {
          pbr.roughnessFactor = clamp(exportRoughness, 0, 1);
        }
      }
    }

    const matDef: GltfMaterial = {
      name: stdMat.name || `Mat_${materials.length}`,
      pbrMetallicRoughness: pbr,
    };

    if (stdMat.bumpMap) {
      const bumpStrength = clamp((stdMat.bumpScale ?? 0.0025) * 480, 0.7, 3.2);
      const normKey = `norm_${stdMat.bumpMap.uuid}_${bumpStrength.toFixed(1)}`;
      const cachedNorm = derivedTexCache.get(normKey);
      if (cachedNorm !== undefined) {
        matDef.normalTexture = { index: cachedNorm, scale: 0.75 };
      } else {
        const normCanvas = buildNormalCanvasFromBump(stdMat.bumpMap, bumpStrength);
        if (normCanvas) {
          const normIdx = await embedCanvasTexture(
            normKey,
            normCanvas,
            `${stdMat.name || 'Mat'}_Normal`
          );
          matDef.normalTexture = { index: normIdx, scale: 0.75 };
        }
      }
    }

    if (stdMat.side === THREE.DoubleSide) {
      matDef.doubleSided = true;
    }
    const matIdx = materials.length;
    materials.push(matDef);
    matCache.set(threeMat, matIdx);
    return matIdx;
  }

  // 1. Inverse Bind Matrices (22 x MAT4 Float32 column-major glTF 2.0)
  const ibmArray = new Float32Array(bones.length * 16);
  for (let i = 0; i < bones.length; i++) {
    ibmArray.set(boneInverses[i].elements, i * 16);
  }
  const ibmSpan = appendBufferChunk(ibmArray);
  const ibmBv = addBufferView(ibmSpan.byteOffset, ibmSpan.byteLength);
  const ibmAcc = addAccessor(ibmBv, 5126, bones.length, 'MAT4');

  // 2. Build Node Hierarchy: [0: Root, 1..22: Bones, 23+: SkinnedMeshes]
  const nodes: GltfNode[] = [];
  const rootChildren: number[] = [1];
  const avatarName = `Avatar_${state.heightCm}cm_${state.weightKg}kg`;
  nodes.push({ name: avatarName, children: rootChildren });

  const poseTargets = getPoseTargets(state.pose, hRatio);
  const tmpPos = new THREE.Vector3();
  const tmpEuler = new THREE.Euler();
  const tmpQuat = new THREE.Quaternion();

  for (let i = 0; i < bones.length; i++) {
    const def = boneDefs[i];
    const bChildIndices: number[] = [];
    for (let j = 0; j < boneDefs.length; j++) {
      if (boneDefs[j].parent === i) bChildIndices.push(1 + j);
    }

    tmpPos.copy(bindPositions[i]);
    if (i === 0) tmpPos.add(poseTargets.hipOffset);

    const boneNode: GltfNode = {
      name: def.name,
      translation: [tmpPos.x, tmpPos.y, tmpPos.z],
    };
    const pr = poseTargets.rot[i];
    if (pr) {
      tmpEuler.set(pr[0], pr[1], pr[2]);
      tmpQuat.setFromEuler(tmpEuler).normalize();
      boneNode.rotation = [tmpQuat.x, tmpQuat.y, tmpQuat.z, tmpQuat.w];
    }
    if (bChildIndices.length > 0) boneNode.children = bChildIndices;
    nodes.push(boneNode);
  }

  const jointIndices = bones.map((_, i) => 1 + i);
  const skins = [
    {
      name: 'Avatar_Armature',
      inverseBindMatrices: ibmAcc,
      skeleton: 1,
      joints: jointIndices,
    },
  ];

  // 3. Serialize all SkinnedMeshes + Morph Targets
  const meshes: GltfMesh[] = [];
  let headNodeIdx: number | null = null;
  for (const meshObj of skinnedMeshes) {
    const geo = meshObj.geometry;
    const posAttr = geo.attributes.position;
    const normAttr = geo.attributes.normal;
    const uvAttr = geo.attributes.uv;
    const siAttr = geo.attributes.skinIndex;
    const swAttr = geo.attributes.skinWeight;
    const vCount = posAttr.count;

    const posData = new Float32Array(vCount * 3);
    const normData = new Float32Array(vCount * 3);
    const uvData = new Float32Array(vCount * 2);
    const jointsData = new Uint16Array(vCount * 4);
    const weightsData = new Float32Array(vCount * 4);

    const pMin = [Infinity, Infinity, Infinity];
    const pMax = [-Infinity, -Infinity, -Infinity];

    for (let i = 0; i < vCount; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const z = posAttr.getZ(i);
      posData[i * 3] = x;
      posData[i * 3 + 1] = y;
      posData[i * 3 + 2] = z;
      if (x < pMin[0]) pMin[0] = x;
      if (y < pMin[1]) pMin[1] = y;
      if (z < pMin[2]) pMin[2] = z;
      if (x > pMax[0]) pMax[0] = x;
      if (y > pMax[1]) pMax[1] = y;
      if (z > pMax[2]) pMax[2] = z;

      let nx = normAttr ? normAttr.getX(i) : 0;
      let ny = normAttr ? normAttr.getY(i) : 1;
      let nz = normAttr ? normAttr.getZ(i) : 0;
      const nLen = Math.hypot(nx, ny, nz);
      if (nLen > 1e-6) {
        nx /= nLen;
        ny /= nLen;
        nz /= nLen;
      } else {
        nx = 0;
        ny = 1;
        nz = 0;
      }
      normData[i * 3] = nx;
      normData[i * 3 + 1] = ny;
      normData[i * 3 + 2] = nz;

      // Flip V (CanvasTexture flipY=true -> glTF TEXCOORD_0 top-left origin)
      uvData[i * 2] = uvAttr ? uvAttr.getX(i) : 0.5;
      uvData[i * 2 + 1] = uvAttr ? 1.0 - uvAttr.getY(i) : 0.5;

      let w0 = swAttr ? Math.max(0, swAttr.getX(i)) : 1.0;
      let w1 = swAttr ? Math.max(0, swAttr.getY(i)) : 0.0;
      let w2 = swAttr ? Math.max(0, swAttr.getZ(i)) : 0.0;
      let w3 = swAttr ? Math.max(0, swAttr.getW(i)) : 0.0;
      let wSum = w0 + w1 + w2 + w3;
      if (wSum <= 1e-6) {
        w0 = 1.0;
        w1 = 0;
        w2 = 0;
        w3 = 0;
        wSum = 1.0;
      }
      jointsData[i * 4] = siAttr ? siAttr.getX(i) : 0;
      jointsData[i * 4 + 1] = siAttr ? siAttr.getY(i) : 0;
      jointsData[i * 4 + 2] = siAttr ? siAttr.getZ(i) : 0;
      jointsData[i * 4 + 3] = siAttr ? siAttr.getW(i) : 0;
      weightsData[i * 4] = w0 / wSum;
      weightsData[i * 4 + 1] = w1 / wSum;
      weightsData[i * 4 + 2] = w2 / wSum;
      weightsData[i * 4 + 3] = w3 / wSum;
    }

    const posSpan = appendBufferChunk(posData);
    const posAcc = addAccessor(
      addBufferView(posSpan.byteOffset, posSpan.byteLength, 34962),
      5126,
      vCount,
      'VEC3',
      pMin,
      pMax
    );

    const normSpan = appendBufferChunk(normData);
    const normAcc = addAccessor(
      addBufferView(normSpan.byteOffset, normSpan.byteLength, 34962),
      5126,
      vCount,
      'VEC3'
    );

    const uvSpan = appendBufferChunk(uvData);
    const uvAcc = addAccessor(
      addBufferView(uvSpan.byteOffset, uvSpan.byteLength, 34962),
      5126,
      vCount,
      'VEC2'
    );

    const jSpan = appendBufferChunk(jointsData);
    const jAcc = addAccessor(
      addBufferView(jSpan.byteOffset, jSpan.byteLength, 34962),
      5123,
      vCount,
      'VEC4'
    );

    const wSpan = appendBufferChunk(weightsData);
    const wAcc = addAccessor(
      addBufferView(wSpan.byteOffset, wSpan.byteLength, 34962),
      5126,
      vCount,
      'VEC4'
    );

    let idxAcc: number;
    if (geo.index) {
      const idxAttr = geo.index;
      const idxCount = idxAttr.count;
      const needUint32 = vCount > 65535;
      const idxBuf = needUint32 ? new Uint32Array(idxCount) : new Uint16Array(idxCount);
      for (let k = 0; k < idxCount; k++) idxBuf[k] = idxAttr.getX(k);
      const idxSpan = appendBufferChunk(idxBuf);
      idxAcc = addAccessor(
        addBufferView(idxSpan.byteOffset, idxSpan.byteLength, 34963),
        needUint32 ? 5125 : 5123,
        idxCount,
        'SCALAR'
      );
    } else {
      const needUint32 = vCount > 65535;
      const idxBuf = needUint32 ? new Uint32Array(vCount) : new Uint16Array(vCount);
      for (let k = 0; k < vCount; k++) idxBuf[k] = k;
      const idxSpan = appendBufferChunk(idxBuf);
      idxAcc = addAccessor(
        addBufferView(idxSpan.byteOffset, idxSpan.byteLength, 34963),
        needUint32 ? 5125 : 5123,
        vCount,
        'SCALAR'
      );
    }

    const materialObj = Array.isArray(meshObj.material) ? meshObj.material[0] : meshObj.material;
    const matIdx = await getOrCreateGltfMaterial(materialObj);
    const primitive: GltfPrimitive = {
      attributes: {
        POSITION: posAcc,
        NORMAL: normAcc,
        TEXCOORD_0: uvAcc,
        JOINTS_0: jAcc,
        WEIGHTS_0: wAcc,
      },
      indices: idxAcc,
      material: matIdx,
      mode: 4,
    };

    const meshDef: GltfMesh = { name: meshObj.name, primitives: [primitive] };
    if (geo.morphAttributes?.position && geo.morphAttributes.position.length > 0) {
      const morphPosList = geo.morphAttributes.position;
      const targets: Array<{ POSITION: number }> = [];
      const weights: number[] = [];
      const targetNames: string[] = [];

      for (let mIdx = 0; mIdx < morphPosList.length; mIdx++) {
        const ma = morphPosList[mIdx];
        const dArr = new Float32Array(vCount * 3);
        const dMin = [Infinity, Infinity, Infinity];
        const dMax = [-Infinity, -Infinity, -Infinity];
        for (let v = 0; v < vCount; v++) {
          const dx = ma.getX(v);
          const dy = ma.getY(v);
          const dz = ma.getZ(v);
          dArr[v * 3] = dx;
          dArr[v * 3 + 1] = dy;
          dArr[v * 3 + 2] = dz;
          if (dx < dMin[0]) dMin[0] = dx;
          if (dy < dMin[1]) dMin[1] = dy;
          if (dz < dMin[2]) dMin[2] = dz;
          if (dx > dMax[0]) dMax[0] = dx;
          if (dy > dMax[1]) dMax[1] = dy;
          if (dz > dMax[2]) dMax[2] = dz;
        }
        const dSpan = appendBufferChunk(dArr);
        const dAcc = addAccessor(
          addBufferView(dSpan.byteOffset, dSpan.byteLength, 34962),
          5126,
          vCount,
          'VEC3',
          dMin,
          dMax
        );
        targets.push({ POSITION: dAcc });

        const mName = ma.name || MORPH_TARGET_NAMES[mIdx] || `Morph_${mIdx}`;
        targetNames.push(mName);
        const morphVal =
          mName in state.morphs ? state.morphs[mName as MorphTargetName] : 0;
        weights.push(clamp(morphVal, 0, 1));
      }

      primitive.targets = targets;
      primitive.extras = { targetNames };
      meshDef.weights = weights;
      meshDef.extras = { targetNames };
    }

    const gltfMeshIdx = meshes.length;
    meshes.push(meshDef);

    const meshNodeIdx = nodes.length;
    nodes.push({
      name: meshObj.name,
      mesh: gltfMeshIdx,
      skin: 0,
    });
    if (meshObj.name === 'Head_Sculpted' && meshDef.weights && meshDef.weights.length > 0) {
      headNodeIdx = meshNodeIdx;
    }
    rootChildren.push(meshNodeIdx);
  }

  // 4. Serialize Embedded glTF 2.0 Animation Clips (Skeletal Bones + Facial Shape Keys)
  const animations: GltfAnimation[] = [];
  if (state.exportClips && state.exportClips.length > 0) {
    const bakedClips = buildGltfAnimationClipsData(
      state.exportClips,
      bindPositions,
      hRatio,
      state.morphs
    );

    for (const clip of bakedClips) {
      const channels: GltfAnimationChannel[] = [];
      const samplers: GltfAnimationSampler[] = [];

      const tSpan = appendBufferChunk(clip.times);
      const tBv = addBufferView(tSpan.byteOffset, tSpan.byteLength);
      const timeAcc = addAccessor(
        tBv,
        5126,
        clip.times.length,
        'SCALAR',
        [clip.times[0]],
        [clip.times[clip.times.length - 1]]
      );

      // Hips local translation track (node index 1)
      const hipSpan = appendBufferChunk(clip.hipTranslations);
      const hipBv = addBufferView(hipSpan.byteOffset, hipSpan.byteLength);
      const hipAcc = addAccessor(hipBv, 5126, clip.times.length, 'VEC3');
      const hipSamplerIdx = samplers.length;
      samplers.push({ input: timeAcc, interpolation: 'LINEAR', output: hipAcc });
      channels.push({
        sampler: hipSamplerIdx,
        target: { node: 1, path: 'translation' },
      });

      // Skeletal bone quaternion rotation tracks (node index 1 + boneIndex)
      for (const boneTrack of clip.boneRotations) {
        const rotSpan = appendBufferChunk(boneTrack.values);
        const rotBv = addBufferView(rotSpan.byteOffset, rotSpan.byteLength);
        const rotAcc = addAccessor(rotBv, 5126, clip.times.length, 'VEC4');
        const rotSamplerIdx = samplers.length;
        samplers.push({ input: timeAcc, interpolation: 'LINEAR', output: rotAcc });
        channels.push({
          sampler: rotSamplerIdx,
          target: { node: 1 + boneTrack.boneIndex, path: 'rotation' },
        });
      }

      // Head_Sculpted facial morph target weights track (5 morph targets packed per keyframe)
      if (headNodeIdx !== null) {
        const wSpan = appendBufferChunk(clip.morphWeights);
        const wBv = addBufferView(wSpan.byteOffset, wSpan.byteLength);
        const wAcc = addAccessor(wBv, 5126, clip.morphWeights.length, 'SCALAR');
        const wSamplerIdx = samplers.length;
        samplers.push({ input: timeAcc, interpolation: 'LINEAR', output: wAcc });
        channels.push({
          sampler: wSamplerIdx,
          target: { node: headNodeIdx, path: 'weights' },
        });
      }

      animations.push({
        name: clip.name,
        channels,
        samplers,
      });
    }
  }

  // Merge BIN chunks
  const totalBinLen = byteOffset;
  const binBytes = new Uint8Array(totalBinLen);
  let writePos = 0;
  for (const ch of binChunks) {
    binBytes.set(ch, writePos);
    writePos += ch.byteLength;
  }

  const gltfJson: Record<string, unknown> = {
    asset: {
      version: '2.0',
      generator: 'Studio Avatar 3D Rigged Exporter',
    },
    scene: 0,
    scenes: [{ name: 'Scene', nodes: [0] }],
    nodes,
    skins,
    meshes,
    materials,
    textures,
    images,
    samplers,
    accessors,
    bufferViews,
    buffers: [{ byteLength: totalBinLen }],
  };
  if (animations.length > 0) {
    gltfJson.animations = animations;
  }

  const jsonStr = JSON.stringify(gltfJson);
  const jsonRaw = new TextEncoder().encode(jsonStr);
  const jsonAlignedLen = (jsonRaw.byteLength + 3) & ~3;
  const jsonBytes = new Uint8Array(jsonAlignedLen);
  jsonBytes.fill(0x20); // JSON chunk padding with ASCII spaces per glTF 2.0 spec
  jsonBytes.set(jsonRaw);

  const totalGlbLen = 12 + 8 + jsonBytes.byteLength + 8 + binBytes.byteLength;
  const outBuf = new ArrayBuffer(totalGlbLen);
  const dv = new DataView(outBuf);
  const outU8 = new Uint8Array(outBuf);

  // glTF 2.0 Header (12 bytes)
  dv.setUint32(0, 0x46546c67, true); // 'glTF'
  dv.setUint32(4, 2, true); // version 2
  dv.setUint32(8, totalGlbLen, true);

  // Chunk 0: JSON
  dv.setUint32(12, jsonBytes.byteLength, true);
  dv.setUint32(16, 0x4e4f534a, true); // 'JSON'
  outU8.set(jsonBytes, 20);

  // Chunk 1: BIN
  const binHeaderOff = 20 + jsonBytes.byteLength;
  dv.setUint32(binHeaderOff, binBytes.byteLength, true);
  dv.setUint32(binHeaderOff + 4, 0x004e4942, true); // 'BIN\0'
  outU8.set(binBytes, binHeaderOff + 8);

  return outBuf;
}
