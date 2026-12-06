import * as THREE from 'three';
import { BONE_IDX } from '../../types/avatar';
import { clamp, smoothstep } from '../../utils/math';
import { attachSkinWeights, remapUVsToRect } from '../geometryUtils';

export const HEAD_BASE_RX = 0.076;
export const HEAD_BASE_RY = 0.1095;
export const HEAD_BASE_RZ = 0.095;

/**
 * Shared cranium & forehead base envelope used identically by both `headBuilder.ts`
 * and `hairBuilder.ts` so the swept-back hairline, crown dome, and temples lock flush
 * onto the gently sloping human frontal bone with zero forehead shelf or poke-through.
 */
export function evalCraniumUpperProfile(
  nx: number,
  ny: number,
  nz: number,
  headSlimFactor = 1.0
): { rx: number; ry: number; rz: number; dx: number; dz: number } {
  const absX = Math.abs(nx);
  const headRx = HEAD_BASE_RX * (0.95 + 0.05 * headSlimFactor);
  const headRy = HEAD_BASE_RY;
  const headRz = HEAD_BASE_RZ;

  let widthMod = 1.0;
  if (ny > 0.14) {
    // Broad natural parietal/frontal width tapering gently toward crown apex
    widthMod = 1.016 - Math.max(0, ny - 0.56) * 0.14;
  }

  const depthMod =
    nz < 0 ? 1.0 + smoothstep(-0.35, 0.22, ny) * 0.072 * smoothstep(0.0, -0.55, nz) : 1.0;

  // 1. Continuous human anterior U-arch (squares the sharp ellipsoid nose/forehead keel
  //    smoothly across the ENTIRE face & frontal bone so top-down view forms a broad natural
  //    human oval instead of a bulbous forehead dome overhanging a pinched triangle!)
  const frontUpperMask = smoothstep(0.06, 0.52, nz) * smoothstep(0.88, 0.42, ny);
  const centralKeelFlatten = Math.exp(-(nx * nx) / 0.25) * 0.0086;
  // Gentle frontal eminences / brow-corner lateral support so temples turn cleanly back
  const frontalEminenceSupport =
    Math.exp(-((absX - 0.48) ** 2 / 0.075)) *
    smoothstep(0.04, 0.34, ny) *
    smoothstep(0.82, 0.46, ny) *
    0.0038;

  // 2. Anatomically sloped adult male forehead: slopes gracefully BACKWARD above the
  //    supraorbital brow ridge (y > 0.18) into the rounded cranium (zero Beluga bulge!)
  const foreheadSlopeBack =
    smoothstep(0.18, 0.58, ny) *
    smoothstep(0.95, 0.56, ny) *
    smoothstep(0.12, 0.62, nz) *
    Math.exp(-(nx * nx) / 0.68) *
    0.0046;

  // Subtle temporal plane hollowing behind lateral brow corners
  const templePlane =
    Math.exp(-((absX - 0.69) ** 2 / 0.046 + (ny - 0.24) ** 2 / 0.055)) *
    smoothstep(0.08, 0.58, nz);

  const dx = -Math.sign(nx) * templePlane * 0.0022;
  const dz = (-centralKeelFlatten + frontalEminenceSupport) * frontUpperMask - foreheadSlopeBack;

  return {
    rx: headRx * widthMod,
    ry: headRy,
    rz: headRz * depthMod,
    dx,
    dz,
  };
}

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

  const headRx = HEAD_BASE_RX * (0.95 + 0.05 * headSlimFactor);
  const headRy = HEAD_BASE_RY;
  const headRz = HEAD_BASE_RZ;

  const blinkArr: number[] = [];
  const smileArr: number[] = [];
  const seriousArr: number[] = [];
  const mouthOpenArr: number[] = [];
  const browUpArr: number[] = [];

  for (let i = 0; i < origCount; i++) {
    const x = basePos.getX(i);
    const y = basePos.getY(i);
    const z = basePos.getZ(i);
    const absX = Math.abs(x);
    const iy = Math.floor(i / stride);

    const upper = evalCraniumUpperProfile(x, y, z, headSlimFactor);

    let widthMod = upper.rx / headRx;
    if (y < 0.08) {
      const t = clamp((0.08 - y) / 1.08, 0, 1);
      // Structured adult male jawline: crisp gonial angle below ears tapering to a balanced masculine chin
      const jawCorner =
        Math.exp(-Math.pow((y + 0.49) / 0.155, 2)) *
        Math.exp(-Math.pow((z + 0.06) / 0.42, 2)) *
        0.096;
      const ramusPlane =
        Math.exp(-Math.pow((y + 0.34) / 0.2, 2)) *
        Math.exp(-Math.pow((z + 0.14) / 0.34, 2)) *
        0.036;
      const chinWidth =
        Math.exp(-Math.pow((y + 0.77) / 0.15, 2)) * smoothstep(0.12, 0.62, z) * 0.088;
      widthMod =
        1.0 -
        Math.pow(t, 1.44) * (0.33 - (headSlimFactor - 1) * 0.11) +
        jawCorner +
        ramusPlane +
        chinWidth;
    }

    let vx = x * headRx * widthMod + upper.dx;
    let vy = y * headRy;
    let vz = z * upper.rz + upper.dz;

    // Lower-face lateral U-arch support (smoothly extends the upper frontal arch across cheeks & jaw
    // so top-down and 3/4 views show a harmonious, solid human face without a pinched V-cone!)
    const lowerArchMask =
      smoothstep(0.06, 0.52, z) * smoothstep(0.14, -0.06, y) * smoothstep(-0.96, -0.74, y);
    const lateralCheekJawSupport =
      Math.exp(-((absX - 0.53) ** 2 / 0.085)) *
      smoothstep(0.08, -0.52, y) *
      smoothstep(-0.94, -0.66, y) *
      0.0062;
    vz += lateralCheekJawSupport * lowerArchMask;

    // Orthognathic lower-face vertical plane compensation (counteracts lower sphere pullback so
    // maxilla, lips, and chin sit cleanly forward in profile instead of receding into a baby jaw)
    const lowerSphereLoss = y < 0 ? 1.0 - Math.sqrt(Math.max(0.04, 1.0 - y * y)) : 0;
    const lowerPlaneMask =
      smoothstep(-0.12, 0.36, z) * Math.exp(-(x * x) / 1.08) * smoothstep(-0.97, -0.78, y);
    vz += lowerSphereLoss * headRz * 0.45 * lowerPlaneMask;

    // Crisp mandibular border running from chin back to the gonion (jaw angle below ear)
    const jawLineY = -0.75 + smoothstep(0.56, -0.18, z) * 0.27;
    const mandibleRidge =
      Math.exp(-Math.pow((y - jawLineY) / 0.11, 2)) *
      smoothstep(-0.3, 0.42, z) *
      smoothstep(0.16, 0.58, absX);
    vy -= mandibleRidge * 0.003;
    vz += mandibleRidge * 0.0036;
    vx += Math.sign(x) * mandibleRidge * 0.0022;

    // Clean horizontal submental underside & sub-mandibular tuck -> crisp cervicomental jaw shadow in side view
    const submentalLift = smoothstep(-0.68, -0.95, y) * smoothstep(0.52, -0.04, z);
    vy += submentalLift * 0.0225;
    const subJawTuck =
      smoothstep(jawLineY - 0.02, jawLineY - 0.19, y) *
      smoothstep(-0.34, 0.44, z) *
      smoothstep(0.18, 0.65, absX);
    vx -= Math.sign(x) * subJawTuck * 0.0034;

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

    if (z > 0.08) {
      const frontMask = smoothstep(0.08, 0.52, z);

      // 1. Deeply framed orbital sockets + medial canthus recess + eyeball dome + sculpted eyelids
      //    Centered at |x|=0.368 (matches eyeOffset = w * 0.060 in textures.ts)
      const eyeOrbit = Math.exp(-((absX - 0.368) ** 2 / 0.032 + (y - 0.028) ** 2 / 0.0155));
      const medialCanthusRecess = Math.exp(
        -((absX - 0.215) ** 2 / 0.012 + (y - 0.024) ** 2 / 0.008)
      );
      const lateralOrbitalRim = Math.exp(
        -((absX - 0.58) ** 2 / 0.018 + (y - 0.035) ** 2 / 0.024)
      );
      const eyeballDome = Math.exp(-((absX - 0.368) ** 2 / 0.0125 + (y - 0.026) ** 2 / 0.0042));
      const lidArchY = 0.064 - (absX - 0.368) ** 2 * 0.55;
      const upperLidFold = Math.exp(
        -((absX - 0.368) ** 2 / 0.02 + (y - lidArchY) ** 2 / 0.0011)
      );
      const lidCrease = Math.exp(
        -((absX - 0.368) ** 2 / 0.018 + (y - (lidArchY + 0.024)) ** 2 / 0.00055)
      );
      const lowerLidRim = Math.exp(-((absX - 0.368) ** 2 / 0.018 + (y + 0.014) ** 2 / 0.00095));
      const tearTrough = Math.exp(-((absX - 0.335) ** 2 / 0.022 + (y + 0.056) ** 2 / 0.0028));
      vz +=
        (-eyeOrbit * 0.0114 -
          medialCanthusRecess * 0.0028 +
          lateralOrbitalRim * 0.0024 +
          eyeballDome * 0.0044 +
          upperLidFold * 0.0037 -
          lidCrease * 0.0017 +
          lowerLidRim * 0.002 -
          tearTrough * 0.0011) *
        frontMask;

      // 2. Sculpted masculine supraorbital brow ridge & glabella overhanging the orbital sockets
      //    (clearly forward of the sloping forehead & recessed cornea in both side and top-down views!)
      const browOuter = Math.exp(-((absX - 0.375) ** 2 / 0.056 + (y - 0.146) ** 2 / 0.0115));
      const browInner = Math.exp(-((absX - 0.165) ** 2 / 0.028 + (y - 0.136) ** 2 / 0.0105));
      const glabella = Math.exp(-(x ** 2 / 0.018 + (y - 0.138) ** 2 / 0.01));
      vz += (browOuter * 0.0058 + browInner * 0.0048 + glabella * 0.0036) * frontMask;

      // 3. Sculpted zygomatic cheekbones, malar arch & masculine buccal plane
      const cheekBone = Math.exp(-((absX - 0.525) ** 2 / 0.058 + (y + 0.075) ** 2 / 0.028));
      const zygomaticArch = Math.exp(-((absX - 0.72) ** 2 / 0.036 + (y + 0.055) ** 2 / 0.02));
      const malarPad = Math.exp(-((absX - 0.355) ** 2 / 0.036 + (y + 0.165) ** 2 / 0.026));
      const buccalHollow = Math.exp(-((absX - 0.5) ** 2 / 0.042 + (y + 0.345) ** 2 / 0.03));
      vx += Math.sign(x) * (cheekBone * 0.0038 + zygomaticArch * 0.0024 - buccalHollow * 0.0025);
      vz += (cheekBone * 0.0048 + malarPad * 0.002 - buccalHollow * 0.0016) * frontMask;

      // 4. Anatomically sculpted adult male nose: clean nasion dip, straight nasal dorsum starting
      //    right below the brow line, sloped lateral nasal walls, soft rounded tip & crisp alar wings
      const nasionDip = Math.exp(-(x ** 2 / 0.018 + (y - 0.058) ** 2 / 0.0072));
      const tBridge = clamp((0.068 - y) / 0.296, 0, 1);
      const bridgeVertRamp = smoothstep(0.088, 0.012, y) * smoothstep(-0.304, -0.236, y);
      const bridgeHeight = 0.25 + 0.75 * Math.pow(tBridge, 0.88);
      const dorsumSigmaSq = 0.009 + tBridge * 0.008;
      const nasalDorsum = Math.exp(-(x * x) / dorsumSigmaSq) * bridgeVertRamp * bridgeHeight;
      const nasalSidewall =
        Math.exp(-(x * x) / (0.024 + tBridge * 0.018)) *
        bridgeVertRamp *
        (0.38 + 0.62 * bridgeHeight);
      const noseTipBulb =
        Math.exp(-(x ** 2 / 0.031 + (y + 0.23) ** 2 / 0.0155)) * smoothstep(-0.312, -0.252, y);
      const noseColumella =
        Math.exp(-(x ** 2 / 0.014 + (y + 0.268) ** 2 / 0.0048)) * smoothstep(-0.316, -0.276, y);
      const noseAlae =
        Math.exp(-((absX - 0.196) ** 2 / 0.01 + (y + 0.246) ** 2 / 0.0082)) *
        smoothstep(-0.308, -0.254, y);
      const alarGroove = Math.exp(-((absX - 0.288) ** 2 / 0.0068 + (y + 0.246) ** 2 / 0.0095));
      const nostrilRecess = Math.exp(-((absX - 0.128) ** 2 / 0.0042 + (y + 0.278) ** 2 / 0.002));
      const subnasaleCut = Math.exp(-(x ** 2 / 0.034 + (y + 0.312) ** 2 / 0.0038));

      vz +=
        (-nasionDip * 0.0036 +
          nasalDorsum * 0.0068 +
          nasalSidewall * 0.0034 +
          noseTipBulb * 0.0054 +
          noseColumella * 0.0024 +
          noseAlae * 0.0058 -
          alarGroove * 0.0021 -
          nostrilRecess * 0.0022 -
          subnasaleCut * 0.0016) *
        frontMask;
      vy -= noseTipBulb * 0.0009;

      // 5. Curved maxillary / oral barrel + philtrum columns (gives natural 3D lip support in profile)
      const oralBarrel =
        Math.exp(-(x ** 2 / 0.28 + (y - (seamY + 0.03)) ** 2 / 0.052)) *
        smoothstep(-0.21, -0.3, y) *
        smoothstep(-0.74, -0.58, y);
      const philtrumDip = Math.exp(-(x ** 2 / 0.0042 + (y + 0.362) ** 2 / 0.0046));
      const philtrumCol = Math.exp(-((absX - 0.07) ** 2 / 0.0024 + (y + 0.362) ** 2 / 0.0044));
      vz += (oralBarrel * 0.0042 - philtrumDip * 0.0016 + philtrumCol * 0.0012) * frontMask;

      // 6. Sculpted masculine lips on Ricketts' E-line (upper lip gently overhangs lower lip in profile)
      const upperLipBow = Math.exp(
        -((absX - 0.135) ** 2 / 0.044 + (y - (seamY + 0.042)) ** 2 / 0.0046)
      );
      const upperLipCenter = Math.exp(-(x ** 2 / 0.022 + (y - (seamY + 0.032)) ** 2 / 0.0038));
      const lowerLip = Math.exp(-(x ** 2 / 0.072 + (y - (seamY - 0.048)) ** 2 / 0.0068));
      const lipSeam = Math.exp(-(x ** 2 / 0.088 + (y - seamY) ** 2 / 0.0011));
      const mouthCornerDip = Math.exp(-((absX - 0.37) ** 2 / 0.0095 + (y - seamY) ** 2 / 0.0038));
      vz +=
        (upperLipBow * 0.0038 +
          upperLipCenter * 0.0023 +
          lowerLip * 0.0047 -
          lipSeam * 0.0023 -
          mouthCornerDip * 0.002) *
        frontMask;

      // 7. Defined mentolabial hollow + strong, subtly squared masculine chin
      const mentolabial = Math.exp(-(x ** 2 / 0.052 + (y + 0.638) ** 2 / 0.0074));
      const chinPadCenter = Math.exp(-(x ** 2 / 0.095 + (y + 0.772) ** 2 / 0.029));
      const chinLateralSquare = Math.exp(-((absX - 0.19) ** 2 / 0.024 + (y + 0.772) ** 2 / 0.024));
      vz += (-mentolabial * 0.0056 + chinPadCenter * 0.0182 + chinLateralSquare * 0.0026) * frontMask;

      // 1. Blink
      const upperLidMask =
        Math.exp(-((absX - 0.368) ** 2 / 0.028 + (y - 0.064) ** 2 / 0.004)) * frontMask;
      by = -upperLidMask * 0.0098;
      bz = upperLidMask * 0.0034;

      // 2. Smile
      const lipCorner =
        Math.exp(-((absX - 0.382) ** 2 / 0.024 + (y - seamY) ** 2 / 0.0088)) * frontMask;
      const cheekLift =
        Math.exp(-((absX - 0.455) ** 2 / 0.05 + (y + 0.14) ** 2 / 0.03)) * frontMask;
      sx = Math.sign(x) * lipCorner * 0.0054;
      sy = lipCorner * 0.0074 + cheekLift * 0.0034;
      sz = -lipCorner * 0.0024 + cheekLift * 0.0032;

      // 3. Serious
      const browFrown =
        Math.exp(-((absX - 0.21) ** 2 / 0.036 + (y - 0.146) ** 2 / 0.012)) * frontMask;
      const lipFirm = Math.exp(-(x ** 2 / 0.078 + (y - seamY) ** 2 / 0.0085)) * frontMask;
      rrx = -Math.sign(x) * browFrown * 0.0028;
      rry = -browFrown * 0.0044 - lipFirm * 0.0012;
      rrz = browFrown * 0.0032 - lipFirm * 0.0016;

      // 4. MouthOpen
      if (iy <= seamRow) {
        const upperLipLift =
          smoothstep(seamY + 0.1, seamY - 0.002, y) * Math.exp(-(x * x) / 0.076) * frontMask;
        moy = upperLipLift * 0.003;
        moz = upperLipLift * 0.0012;
      } else {
        const tNearLip = smoothstep(seamY - 0.22, seamY, y);
        const slitProfile =
          absX < 0.375 ? Math.cos((absX / 0.375) * Math.PI * 0.5) : 0;
        const jawWideProfile = Math.exp(-(x * x) / 0.24);
        const latProfile = slitProfile * tNearLip + jawWideProfile * (1 - tNearLip);
        const jawT = smoothstep(-0.96, -0.76, y);
        const jawDrop = latProfile * jawT * frontMask;
        moy = -jawDrop * 0.0185;
        moz = -jawDrop * 0.0048;
      }

      // 5. BrowUp
      const browLift =
        Math.exp(-((absX - 0.365) ** 2 / 0.07 + (y - 0.158) ** 2 / 0.019)) * frontMask;
      buy = browLift * 0.0076;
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

  appendTeethArch(0.021, 0.017, 0.0585, -0.0425, -0.053, false, 0.0, 0.0);
  appendTeethArch(0.019, 0.0155, 0.0578, -0.0508, -0.06, true, -0.0162, -0.0044);

  const tongueGeo = new THREE.SphereGeometry(0.014, 14, 10);
  tongueGeo.scale(1.02, 0.42, 1.15);
  tongueGeo.translate(headCenter.x, headCenter.y - 0.0565, headCenter.z + 0.054);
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
