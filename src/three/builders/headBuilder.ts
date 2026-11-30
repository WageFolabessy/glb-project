import * as THREE from 'three';
import { BONE_IDX } from '../../types/avatar';
import { clamp, smoothstep } from '../../utils/math';
import { attachSkinWeights, remapUVsToRect } from '../geometryUtils';

/**
 * Kepala pahatan presisi + rongga mulut watertight, gigi, lidah & 5 real shape keys (morph targets).
 */
export function createSculptedHeadWithMorphs(
  headCenter: THREE.Vector3,
  headSlimFactor: number
): THREE.BufferGeometry {
  const wSegs = 96;
  const hSegs = 72;
  const stride = wSegs + 1;
  const seamRow = 47;
  const colStart = 42;
  const colEnd = 54;
  const seamY = Math.cos((seamRow / hSegs) * Math.PI);

  const baseGeo = new THREE.SphereGeometry(1, wSegs, hSegs, -Math.PI / 2, Math.PI * 2);
  const basePos = baseGeo.attributes.position;
  const baseUV = baseGeo.attributes.uv;
  const origCount = basePos.count;

  const headRx = 0.076 * (0.95 + 0.05 * headSlimFactor);
  const headRy = 0.11;
  const headRz = 0.095;

  const blinkArr: number[] = [];
  const smileArr: number[] = [];
  const seriousArr: number[] = [];
  const mouthOpenArr: number[] = [];
  const browUpArr: number[] = [];

  for (let i = 0; i < origCount; i++) {
    const x = basePos.getX(i);
    const y = basePos.getY(i);
    const z = basePos.getZ(i);
    const iy = Math.floor(i / stride);

    let widthMod = 1.0;
    if (y > 0.18) {
      widthMod = 1.022 - Math.max(0, y - 0.58) * 0.15;
    } else if (y < 0.08) {
      const t = clamp((0.08 - y) / 1.08, 0, 1);
      // Slim, gently tapered jawline narrowing toward a softly rounded chin
      const jawCorner =
        Math.exp(-Math.pow((y + 0.43) / 0.19, 2)) *
        Math.exp(-Math.pow((z + 0.04) / 0.46, 2)) *
        0.056;
      const chinWidth =
        Math.exp(-Math.pow((y + 0.74) / 0.15, 2)) * smoothstep(0.18, 0.68, z) * 0.046;
      widthMod =
        1.0 - Math.pow(t, 1.28) * (0.35 - (headSlimFactor - 1) * 0.12) + jawCorner + chinWidth;
    }

    const depthMod =
      z < 0 ? 1.0 + smoothstep(-0.35, 0.2, y) * 0.07 * smoothstep(0.0, -0.55, z) : 1.0;

    let vx = x * headRx * widthMod;
    let vy = y * headRy;
    let vz = z * headRz * depthMod;

    // Smooth open forehead contour matching user's portrait
    const foreheadFill =
      smoothstep(0.14, 0.58, y) *
      smoothstep(0.94, 0.54, y) *
      smoothstep(0.15, 0.65, z) *
      Math.exp(-(x * x) / 0.54);
    vz += foreheadFill * 0.012;

    const lowerSphereLoss = y < 0 ? 1.0 - Math.sqrt(Math.max(0.04, 1.0 - y * y)) : 0;
    const lowerPlaneMask =
      smoothstep(-0.15, 0.35, z) * Math.exp(-(x * x) / 0.54) * smoothstep(-0.97, -0.77, y);
    vz += lowerSphereLoss * headRz * 0.85 * lowerPlaneMask;

    const mandibleRidge =
      Math.exp(-Math.pow((y + 0.52 + Math.max(0, z) * 0.2) / 0.16, 2)) *
      smoothstep(-0.22, 0.36, z) *
      smoothstep(0.2, 0.56, Math.abs(x));
    vy -= mandibleRidge * 0.0032;
    vz += mandibleRidge * 0.0046;

    const submentalLift = smoothstep(-0.75, -0.98, y) * smoothstep(0.38, -0.1, z);
    vy += submentalLift * 0.0095;

    const bx = 0;
    let by = 0;
    let bz = 0;
    let sx = 0;
    let sy = 0;
    let sz = 0;
    let rrx = 0;
    let rry = 0;
    let rrz = 0;
    const mox = 0;
    let moy = 0;
    let moz = 0;
    const bux = 0;
    let buy = 0;
    let buz = 0;

    if (z > 0.1) {
      const frontMask = smoothstep(0.1, 0.55, z);

      // Almond-shaped gently recessed eye sockets
      const eyeL = Math.exp(-((x + 0.405) ** 2 / 0.044 + (y - 0.025) ** 2 / 0.02));
      const eyeR = Math.exp(-((x - 0.405) ** 2 / 0.044 + (y - 0.025) ** 2 / 0.02));
      vz -= (eyeL + eyeR) * 0.0048 * frontMask;

      // Subtle brow ridge sitting relatively close above eyes with gentle inner focus
      const browOuter = Math.exp(-((Math.abs(x) - 0.39) ** 2 / 0.06 + (y - 0.142) ** 2 / 0.013));
      const browInner = Math.exp(-((Math.abs(x) - 0.175) ** 2 / 0.028 + (y - 0.125) ** 2 / 0.012));
      vz += (browOuter * 0.0026 + browInner * 0.0022) * frontMask;

      // Natural Southeast Asian zygomatic cheekbone fullness
      const cheekBone = Math.exp(-((Math.abs(x) - 0.51) ** 2 / 0.068 + (y + 0.055) ** 2 / 0.038));
      vx += Math.sign(x) * cheekBone * 0.003;
      vz += cheekBone * 0.0028 * frontMask;

      // Distinctive nose: medium-broad bridge widening to a fuller rounded tip & soft flared alae
      const nasionDip = Math.exp(-(x ** 2 / 0.024 + (y - 0.05) ** 2 / 0.012));
      const noseBridge = Math.exp(-(x ** 2 / 0.032 + (y + 0.088) ** 2 / 0.044));
      const noseTip = Math.exp(-(x ** 2 / 0.058 + (y + 0.222) ** 2 / 0.024));
      const noseAlae = Math.exp(-((Math.abs(x) - 0.232) ** 2 / 0.023 + (y + 0.238) ** 2 / 0.013));
      const alarGroove = Math.exp(-((Math.abs(x) - 0.325) ** 2 / 0.01 + (y + 0.232) ** 2 / 0.013));
      vz +=
        (-nasionDip * 0.003 +
          noseBridge * 0.0062 +
          noseTip * 0.0124 +
          noseAlae * 0.0084 -
          alarGroove * 0.002) *
        frontMask;
      vy -= noseTip * 0.0014;

      const philtrumDip = Math.exp(-(x ** 2 / 0.0056 + (y + 0.345) ** 2 / 0.0058));
      vz -= philtrumDip * 0.0016 * frontMask;

      // Plush, symmetrical full lips with clear cupid's bow
      const upperLipBow = Math.exp(
        -((Math.abs(x) - 0.14) ** 2 / 0.052 + (y - (seamY + 0.038)) ** 2 / 0.0062)
      );
      const upperLipCenter = Math.exp(-(x ** 2 / 0.024 + (y - (seamY + 0.032)) ** 2 / 0.005));
      const lowerLip = Math.exp(-(x ** 2 / 0.068 + (y - (seamY - 0.042)) ** 2 / 0.0092));
      const lipSeam = Math.exp(-(x ** 2 / 0.074 + (y - seamY) ** 2 / 0.0016));
      vz +=
        (upperLipBow * 0.0052 +
          upperLipCenter * 0.003 +
          lowerLip * 0.0056 -
          lipSeam * 0.0024) *
        frontMask;

      const mentolabial = Math.exp(-(x ** 2 / 0.048 + (y + 0.61) ** 2 / 0.011));
      const chinPad = Math.exp(-(x ** 2 / 0.044 + (y + 0.755) ** 2 / 0.025));
      vz += (-mentolabial * 0.0028 + chinPad * 0.0046) * frontMask;

      // 1. Blink
      const upperLidMask =
        Math.exp(-((Math.abs(x) - 0.415) ** 2 / 0.032 + (y - 0.068) ** 2 / 0.0042)) * frontMask;
      by = -upperLidMask * 0.0092;
      bz = upperLidMask * 0.0034;

      // 2. Smile
      const lipCorner =
        Math.exp(-((Math.abs(x) - 0.365) ** 2 / 0.022 + (y - seamY) ** 2 / 0.0085)) * frontMask;
      const cheekLift =
        Math.exp(-((Math.abs(x) - 0.46) ** 2 / 0.05 + (y + 0.14) ** 2 / 0.03)) * frontMask;
      sx = Math.sign(x) * lipCorner * 0.0056;
      sy = lipCorner * 0.0076 + cheekLift * 0.0034;
      sz = -lipCorner * 0.0024 + cheekLift * 0.0032;

      // 3. Serious
      const browFrown =
        Math.exp(-((Math.abs(x) - 0.22) ** 2 / 0.038 + (y - 0.142) ** 2 / 0.012)) * frontMask;
      const lipFirm = Math.exp(-(x ** 2 / 0.068 + (y - seamY) ** 2 / 0.0085)) * frontMask;
      rrx = -Math.sign(x) * browFrown * 0.0032;
      rry = -browFrown * 0.0052 - lipFirm * 0.0014;
      rrz = browFrown * 0.0036 - lipFirm * 0.0018;

      // 4. MouthOpen
      if (iy <= seamRow) {
        const upperLipLift =
          smoothstep(seamY + 0.1, seamY - 0.002, y) * Math.exp(-(x * x) / 0.065) * frontMask;
        moy = upperLipLift * 0.003;
        moz = upperLipLift * 0.0012;
      } else {
        const tNearLip = smoothstep(seamY - 0.22, seamY, y);
        const slitProfile =
          Math.abs(x) < 0.345 ? Math.cos((Math.abs(x) / 0.345) * Math.PI * 0.5) : 0;
        const jawWideProfile = Math.exp(-(x * x) / 0.22);
        const latProfile = slitProfile * tNearLip + jawWideProfile * (1 - tNearLip);
        const jawT = smoothstep(-0.96, -0.76, y);
        const jawDrop = latProfile * jawT * frontMask;
        moy = -jawDrop * 0.0185;
        moz = -jawDrop * 0.0048;
      }

      // 5. BrowUp
      const browLift =
        Math.exp(-((Math.abs(x) - 0.38) ** 2 / 0.072 + (y - 0.155) ** 2 / 0.019)) * frontMask;
      buy = browLift * 0.0078;
      buz = browLift * 0.0016;
    }

    basePos.setXYZ(i, vx + headCenter.x, vy + headCenter.y, vz + headCenter.z);
    blinkArr.push(bx, by, bz);
    smileArr.push(sx, sy, sz);
    seriousArr.push(rrx, rry, rrz);
    mouthOpenArr.push(mox, moy, moz);
    browUpArr.push(bux, buy, buz);
  }

  baseGeo.computeVertexNormals();
  const baseNorm = baseGeo.attributes.normal;

  const posArr = Array.from(basePos.array);
  const normArr = Array.from(baseNorm.array);
  const uvArr = Array.from(baseUV.array);
  const idxArr = baseGeo.index ? Array.from(baseGeo.index.array) : [];

  function copyVertWithDeltas(srcIdx: number, moX: number, moY: number, moZ: number): number {
    const newIdx = posArr.length / 3;
    posArr.push(posArr[srcIdx * 3], posArr[srcIdx * 3 + 1], posArr[srcIdx * 3 + 2]);
    normArr.push(normArr[srcIdx * 3], normArr[srcIdx * 3 + 1], normArr[srcIdx * 3 + 2]);
    uvArr.push(uvArr[srcIdx * 2], uvArr[srcIdx * 2 + 1]);
    blinkArr.push(blinkArr[srcIdx * 3], blinkArr[srcIdx * 3 + 1], blinkArr[srcIdx * 3 + 2]);
    smileArr.push(smileArr[srcIdx * 3], smileArr[srcIdx * 3 + 1], smileArr[srcIdx * 3 + 2]);
    seriousArr.push(seriousArr[srcIdx * 3], seriousArr[srcIdx * 3 + 1], seriousArr[srcIdx * 3 + 2]);
    mouthOpenArr.push(moX, moY, moZ);
    browUpArr.push(browUpArr[srcIdx * 3], browUpArr[srcIdx * 3 + 1], browUpArr[srcIdx * 3 + 2]);
    return newIdx;
  }

  function addVert(
    vx: number,
    vy: number,
    vz: number,
    nx: number,
    ny: number,
    nz: number,
    u: number,
    v: number,
    moX: number,
    moY: number,
    moZ: number
  ): number {
    const newIdx = posArr.length / 3;
    posArr.push(vx, vy, vz);
    normArr.push(nx, ny, nz);
    uvArr.push(u, v);
    blinkArr.push(0, 0, 0);
    smileArr.push(0, 0, 0);
    seriousArr.push(0, 0, 0);
    mouthOpenArr.push(moX, moY, moZ);
    browUpArr.push(0, 0, 0);
    return newIdx;
  }

  const upperSeamIdx: Record<number, number> = {};
  const lowerSeamIdx: Record<number, number> = {};
  const mouthArch = (col: number) => Math.sin(((col - colStart) / (colEnd - colStart)) * Math.PI);
  for (let col = colStart; col <= colEnd; col++) {
    const vTop = seamRow * stride + col;
    upperSeamIdx[col] = vTop;
    if (col === colStart || col === colEnd) {
      lowerSeamIdx[col] = vTop;
      mouthOpenArr[vTop * 3 + 1] = 0.0005;
      mouthOpenArr[vTop * 3 + 2] = 0;
    } else {
      const arch = mouthArch(col);
      lowerSeamIdx[col] = copyVertWithDeltas(vTop, 0, -0.0185 * arch, -0.0048 * arch);
    }
  }

  for (let t = 0; t < idxArr.length; t += 3) {
    const a = idxArr[t];
    const b = idxArr[t + 1];
    const c = idxArr[t + 2];
    const hasLowerRow =
      Math.floor(a / stride) === seamRow + 1 ||
      Math.floor(b / stride) === seamRow + 1 ||
      Math.floor(c / stride) === seamRow + 1;
    if (!hasLowerRow) continue;
    for (let k = 0; k < 3; k++) {
      const v = idxArr[t + k];
      const row = Math.floor(v / stride);
      const col = v % stride;
      if (row === seamRow && col > colStart && col < colEnd) {
        idxArr[t + k] = lowerSeamIdx[col];
      }
    }
  }

  const bagVertStart = posArr.length / 3;
  const uLipRimIdx: number[] = [];
  const lLipRimIdx: number[] = [];
  const uInIdx: number[] = [];
  const lInIdx: number[] = [];
  const uBackIdx: number[] = [];
  const lBackIdx: number[] = [];
  const numCols = colEnd - colStart;

  for (let c = 0; c <= numCols; c++) {
    const col = colStart + c;
    const arch = mouthArch(col);
    const sIdx = upperSeamIdx[col];
    const lIdx = lowerSeamIdx[col];
    const sx = posArr[sIdx * 3];
    const sy = posArr[sIdx * 3 + 1];
    const sz = posArr[sIdx * 3 + 2];

    const moTopY = mouthOpenArr[sIdx * 3 + 1];
    const moTopZ = mouthOpenArr[sIdx * 3 + 2];
    const moBotY = mouthOpenArr[lIdx * 3 + 1];
    const moBotZ = mouthOpenArr[lIdx * 3 + 2];

    const rimU = 0.195;
    const inU = 0.135;
    const cavU = 0.045;

    uLipRimIdx.push(addVert(sx, sy, sz, 0, -0.5, 0.86, rimU, 0.068, 0, moTopY, moTopZ));
    lLipRimIdx.push(addVert(sx, sy, sz, 0, 0.5, 0.86, rimU, 0.068, 0, moBotY, moBotZ));

    uInIdx.push(
      addVert(
        sx,
        sy + 0.001 * arch,
        sz - 0.007 * arch,
        0,
        -1,
        0,
        inU,
        0.065,
        0,
        0.0024 * arch,
        0.0008 * arch
      )
    );
    lInIdx.push(
      addVert(
        sx,
        sy - 0.001 * arch,
        sz - 0.007 * arch,
        0,
        1,
        0,
        inU,
        0.035,
        0,
        -0.0175 * arch,
        -0.0046 * arch
      )
    );

    const backX = headCenter.x + (sx - headCenter.x) * 0.85;
    const backYTop = headCenter.y + seamY * headRy + 0.011;
    const backYBot = headCenter.y + seamY * headRy - 0.011;
    const backZ = headCenter.z + 0.036;

    uBackIdx.push(addVert(backX, backYTop, backZ, 0, -0.4, 0.9, cavU, 0.075, 0, 0, 0));
    lBackIdx.push(addVert(backX, backYBot, backZ, 0, 0.4, 0.9, cavU, 0.025, 0, -0.009 * arch, 0));
  }

  function addQuad(a: number, b: number, c: number, d: number, flip: boolean): void {
    if (flip) {
      idxArr.push(a, c, d, a, d, b);
    } else {
      idxArr.push(a, b, d, a, d, c);
    }
  }

  const internalStartTri = idxArr.length;
  for (let c = 0; c < numCols; c++) {
    addQuad(uLipRimIdx[c], uLipRimIdx[c + 1], uInIdx[c], uInIdx[c + 1], true);
    addQuad(uInIdx[c], uInIdx[c + 1], uBackIdx[c], uBackIdx[c + 1], true);
    addQuad(lLipRimIdx[c], lLipRimIdx[c + 1], lInIdx[c], lInIdx[c + 1], false);
    addQuad(lInIdx[c], lInIdx[c + 1], lBackIdx[c], lBackIdx[c + 1], false);
    addQuad(uBackIdx[c], uBackIdx[c + 1], lBackIdx[c], lBackIdx[c + 1], true);
  }
  idxArr.push(uInIdx[0], lBackIdx[0], uBackIdx[0]);
  idxArr.push(uInIdx[numCols], uBackIdx[numCols], lBackIdx[numCols]);

  function appendTeethArch(
    rx: number,
    rz: number,
    zBase: number,
    yTop: number,
    yBot: number,
    flipV: boolean,
    moY: number,
    moZ: number
  ): void {
    const segs = 12;
    const topRow: number[] = [];
    const botRow: number[] = [];
    const innerRow: number[] = [];
    for (let s = 0; s <= segs; s++) {
      const f = s / segs;
      const ang = (f - 0.5) * 1.64;
      const tx = headCenter.x + Math.sin(ang) * rx;
      const tz = headCenter.z + zBase + Math.cos(ang) * rz;
      const u = 0.258 + f * 0.1;
      const vTop = flipV ? 0.018 : 0.092;
      const vBot = flipV ? 0.092 : 0.018;
      const nx = Math.sin(ang);
      const nz = Math.cos(ang);

      topRow.push(addVert(tx, headCenter.y + yTop, tz, nx, 0, nz, u, vTop, 0, moY, moZ));
      botRow.push(addVert(tx, headCenter.y + yBot, tz, nx, 0, nz, u, vBot, 0, moY, moZ));
      innerRow.push(
        addVert(
          tx,
          headCenter.y + (flipV ? yTop : yBot),
          tz - 0.0038,
          0,
          flipV ? 1 : -1,
          0,
          u,
          0.022,
          0,
          moY,
          moZ
        )
      );
    }
    for (let s = 0; s < segs; s++) {
      addQuad(topRow[s], topRow[s + 1], botRow[s], botRow[s + 1], true);
      if (flipV) {
        addQuad(innerRow[s], innerRow[s + 1], topRow[s], topRow[s + 1], false);
      } else {
        addQuad(botRow[s], botRow[s + 1], innerRow[s], innerRow[s + 1], true);
      }
    }
  }

  appendTeethArch(0.021, 0.0205, 0.0668, -0.0425, -0.053, false, 0.0, 0.0);
  appendTeethArch(0.019, 0.0185, 0.066, -0.0508, -0.06, true, -0.0162, -0.0044);

  const tongueGeo = new THREE.SphereGeometry(0.0145, 14, 10);
  tongueGeo.scale(1.02, 0.42, 1.22);
  tongueGeo.translate(headCenter.x, headCenter.y - 0.0565, headCenter.z + 0.061);
  remapUVsToRect(tongueGeo, 0.145, 0.228, 0.02, 0.088);
  const tPos = tongueGeo.attributes.position;
  const tNorm = tongueGeo.attributes.normal;
  const tUv = tongueGeo.attributes.uv;
  const tOffset = posArr.length / 3;
  for (let k = 0; k < tPos.count; k++) {
    addVert(
      tPos.getX(k),
      tPos.getY(k),
      tPos.getZ(k),
      tNorm.getX(k),
      tNorm.getY(k),
      tNorm.getZ(k),
      tUv.getX(k),
      tUv.getY(k),
      0,
      -0.0135,
      -0.0035
    );
  }
  const tIdx = tongueGeo.index;
  if (tIdx) {
    for (let k = 0; k < tIdx.count; k++) {
      idxArr.push(tOffset + tIdx.getX(k));
    }
  }
  tongueGeo.dispose();

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const fNorm = new THREE.Vector3();
  for (let k = bagVertStart; k < tOffset; k++) {
    normArr[k * 3] = 0;
    normArr[k * 3 + 1] = 0;
    normArr[k * 3 + 2] = 0;
  }
  for (let t = internalStartTri; t < idxArr.length; t += 3) {
    const i0 = idxArr[t];
    const i1 = idxArr[t + 1];
    const i2 = idxArr[t + 2];
    if (i0 >= tOffset || i1 >= tOffset || i2 >= tOffset) continue;
    vA.set(posArr[i0 * 3], posArr[i0 * 3 + 1], posArr[i0 * 3 + 2]);
    vB.set(posArr[i1 * 3], posArr[i1 * 3 + 1], posArr[i1 * 3 + 2]);
    vC.set(posArr[i2 * 3], posArr[i2 * 3 + 1], posArr[i2 * 3 + 2]);
    e1.subVectors(vB, vA);
    e2.subVectors(vC, vA);
    fNorm.crossVectors(e1, e2);
    for (const vi of [i0, i1, i2]) {
      if (vi >= bagVertStart) {
        normArr[vi * 3] += fNorm.x;
        normArr[vi * 3 + 1] += fNorm.y;
        normArr[vi * 3 + 2] += fNorm.z;
      }
    }
  }
  for (let k = bagVertStart; k < tOffset; k++) {
    fNorm.set(normArr[k * 3], normArr[k * 3 + 1], normArr[k * 3 + 2]);
    if (fNorm.lengthSq() > 1e-12) fNorm.normalize();
    else fNorm.set(0, 0, 1);
    normArr[k * 3] = fNorm.x;
    normArr[k * 3 + 1] = fNorm.y;
    normArr[k * 3 + 2] = fNorm.z;
  }

  baseGeo.dispose();

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
  geo.setIndex(idxArr);

  geo.morphTargetsRelative = true;
  geo.morphAttributes.position = [
    new THREE.Float32BufferAttribute(blinkArr, 3),
    new THREE.Float32BufferAttribute(smileArr, 3),
    new THREE.Float32BufferAttribute(seriousArr, 3),
    new THREE.Float32BufferAttribute(mouthOpenArr, 3),
    new THREE.Float32BufferAttribute(browUpArr, 3),
  ];

  attachSkinWeights(geo, (_x, y, _z, vertIdx) => {
    if (vertIdx >= origCount) return [[BONE_IDX.Head, 1.0]];
    const tHead = smoothstep(headCenter.y - 0.105, headCenter.y - 0.035, y);
    return [
      [BONE_IDX.Head, tHead],
      [BONE_IDX.Neck, 1 - tHead],
    ];
  });

  return geo;
}
