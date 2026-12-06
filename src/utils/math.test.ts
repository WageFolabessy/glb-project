import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as THREE from 'three';
import {
  ANIMATION_CLIP_CATALOG,
  ANIMATION_CLIP_MAP,
  buildGltfAnimationClipsData,
  evaluateAvatarAnimationClip,
} from '../three/animations';
import {
  buildMergedShoesGeometry,
  evaluateChuck70LastShape,
  getShoeUpperRingSpecs,
  sampleShoeUpperFrontSurface,
} from '../three/builders/accessoriesBuilder';
import {
  buildMergedBodySkinGeometry,
  buildMergedInnerShirtGeometry,
  buildOrganicHandGeometry,
  computeArmLimbWeights,
  createSculptedEarGeometry,
} from '../three/builders/bodyBuilder';
import {
  buildMergedJacketGeometry,
  buildMergedPantsGeometry,
  evaluatePantsLegFoldMod,
  evaluateSleeveFoldMod,
  getPantsCuffMetrics,
} from '../three/builders/clothingBuilder';
import {
  buildMergedHairGeometry,
  createTaperedHairRibbon,
  evaluateHairBottomCapPoint,
  evaluateHairEnclosureBoundaryPoint,
  evaluateInnerHairVolumePoint,
  evaluateUnifiedHairCanopyPoint,
  getAccentLockTrackPositions,
} from '../three/builders/hairBuilder';
import {
  createSculptedHeadWithMorphs,
  evalCraniumUpperProfile,
} from '../three/builders/headBuilder';
import {
  evaluateNeckContactShadow,
  getLightingPresetConfig,
  LIGHTING_PRESETS,
} from '../three/lightingPresets';
import { buildRiggedGLBArrayBuffer } from '../three/glbExporter';
import { computeFacePhotoRect, PBR_SPECS } from '../three/pbrSpecs';
import {
  ANIMATION_CLIP_IDS,
  BONE_IDX,
  DEFAULT_AVATAR_STATE,
  LIGHTING_PRESET_IDS,
  MORPH_TARGET_NAMES,
  type RigData,
} from '../types/avatar';
import { createHumanoidSkeleton, getPoseTargets } from '../three/skeleton';
import {
  calculateBmiMetrics,
  clamp,
  computeBodyProportions,
  shadeHexColor,
  smoothstep,
  validateImageFile,
} from './math';

describe('math utilities', () => {
  it('clamps values within [min, max]', () => {
    assert.equal(clamp(5, 0, 10), 5);
    assert.equal(clamp(-3, 0, 10), 0);
    assert.equal(clamp(42, 0, 10), 10);
  });

  it('computes smoothstep easing accurately', () => {
    assert.equal(smoothstep(0, 1, -0.5), 0);
    assert.equal(smoothstep(0, 1, 0), 0);
    assert.equal(smoothstep(0, 1, 0.5), 0.5);
    assert.equal(smoothstep(0, 1, 1), 1);
    assert.equal(smoothstep(0, 1, 2), 1);
  });

  it('shades hex colors with clamping', () => {
    assert.equal(shadeHexColor('#102030', 10), 'rgb(26, 42, 58)');
    assert.equal(shadeHexColor('#ffffff', 50), 'rgb(255, 255, 255)');
    assert.equal(shadeHexColor('#000000', -20), 'rgb(0, 0, 0)');
  });

  it('calculates BMI categories accurately', () => {
    const slim = calculateBmiMetrics(172, 50);
    assert.equal(slim.category, 'Ramping');
    assert.equal(slim.formattedBmi, '16.9 (Ramping)');

    const ideal = calculateBmiMetrics(172, 65);
    assert.equal(ideal.category, 'Ideal');

    const overweight = calculateBmiMetrics(172, 80);
    assert.equal(overweight.category, 'Berisi');

    const dense = calculateBmiMetrics(172, 95);
    assert.equal(dense.category, 'Padat');
  });

  it('computes body proportions within anatomical bounds', () => {
    const base = computeBodyProportions(172, 50);
    assert.equal(base.hRatio, 1);
    assert.ok(base.wFactor >= 0.84 && base.wFactor <= 1.34);
    assert.ok(base.headSlimFactor >= 0.9 && base.headSlimFactor <= 1.18);

    const heavy = computeBodyProportions(150, 95);
    assert.equal(heavy.wFactor, 1.34);
  });

  it('validates uploaded image files strictly', () => {
    assert.equal(validateImageFile({ type: 'image/png', size: 1024 }).valid, true);
    assert.equal(validateImageFile({ type: 'image/jpeg', size: 5 * 1024 * 1024 }).valid, true);
    assert.equal(validateImageFile({ type: 'image/webp', size: 2048 }).valid, true);
    assert.equal(validateImageFile({ type: 'image/gif', size: 1024 }).valid, false);
    assert.equal(validateImageFile({ type: 'image/png', size: 11 * 1024 * 1024 }).valid, false);
    assert.equal(validateImageFile(null).valid, false);
  });
});

describe('humanoid 22-bone skeleton and pose targets', () => {
  it('builds a valid 22-bone hierarchy with matching inverse bind matrices', () => {
    const rig = createHumanoidSkeleton(1.0, 1.0);
    assert.equal(rig.bones.length, 22);
    assert.equal(rig.boneDefs.length, 22);
    assert.equal(rig.boneInverses.length, 22);
    assert.equal(rig.bones[BONE_IDX.Hips].name, 'Hips');
    assert.equal(rig.bones[BONE_IDX.Head].name, 'Head');
    assert.equal(rig.bones[BONE_IDX.RightToeBase].name, 'RightToeBase');
  });

  it('generates distinct pose rotations and sit hip drop', () => {
    const apose = getPoseTargets('apose', 1.0);
    assert.equal(Object.keys(apose.rot).length, 0);
    assert.equal(apose.hipOffset.y, 0);

    const sit = getPoseTargets('sit', 1.0);
    assert.ok(sit.hipOffset.y < -0.3);
    assert.ok(sit.rot[BONE_IDX.LeftUpLeg]);
    assert.ok(sit.rot[BONE_IDX.LeftLeg]);
  });
});

describe('hair geometry UV continuity', () => {
  it('maps ribbon UVs to a proportional slice instead of squishing [0,1]', () => {
    const ribbon = createTaperedHairRibbon(
      [
        new THREE.Vector3(0, 0.1, 0),
        new THREE.Vector3(0, 0.05, 0.02),
        new THREE.Vector3(0, 0, 0.03),
      ],
      0.015,
      0.004,
      8,
      0.2,
      0.25
    );
    const uv = ribbon.attributes.uv;
    let minU = Infinity;
    let maxU = -Infinity;
    for (let i = 0; i < uv.count; i++) {
      minU = Math.min(minU, uv.getX(i));
      maxU = Math.max(maxU, uv.getX(i));
    }
    assert.ok(Math.abs(minU - 0.2) < 1e-5);
    assert.ok(Math.abs(maxU - 0.45) < 1e-5);
  });

  it('builds merged hair geometry with integer shell tiling, finite UVs, clean face clearance & volume scaling', () => {
    const hc = new THREE.Vector3(0, 1.572, 0.01);
    const geom = buildMergedHairGeometry(hc, 1.0);
    assert.ok(geom !== null);
    const uv = geom.attributes.uv;
    const pos = geom.attributes.position;
    const norm = geom.attributes.normal;
    const sw = geom.attributes.skinWeight;

    assert.ok(pos.count > 4500, `expected rich multi-layer hair mesh, got ${pos.count} verts`);
    let maxU = -Infinity;
    let maxV = -Infinity;
    let faceIntrusionCount = 0;
    let earConchaIntrusionCount = 0;

    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z));

      const nx = norm.getX(i);
      const ny = norm.getY(i);
      const nz = norm.getZ(i);
      assert.ok(Number.isFinite(nx) && Number.isFinite(ny) && Number.isFinite(nz));

      const u = uv.getX(i);
      const v = uv.getY(i);
      assert.ok(Number.isFinite(u) && Number.isFinite(v));
      if (u > maxU) maxU = u;
      if (v > maxV) maxV = v;

      const wSum = sw.getX(i) + sw.getY(i) + sw.getZ(i) + sw.getW(i);
      assert.ok(Math.abs(wSum - 1.0) < 1e-3, `skin weight sum at ${i} = ${wSum}`);

      // Eyes & nose region in front of face must remain 100% clear of stray hair vertices
      if (Math.abs(x - hc.x) < 0.045 && y > hc.y - 0.04 && y < hc.y + 0.025 && z > hc.z + 0.075) {
        faceIntrusionCount++;
      }

      // Recessed ear concha bowl must remain 100% clear of dark scalp shell vertices
      if (
        Math.abs(x - hc.x) > 0.073 &&
        Math.abs(x - hc.x) < 0.088 &&
        y > hc.y - 0.022 &&
        y < hc.y - 0.002 &&
        z > hc.z - 0.017 &&
        z < hc.z - 0.003
      ) {
        earConchaIntrusionCount++;
      }
    }
    assert.equal(Math.round(maxU), 3);
    assert.equal(Math.round(maxV), 2);
    assert.equal(faceIntrusionCount, 0, 'Hair must not intrude over eyes/nose area');
    assert.equal(earConchaIntrusionCount, 0, 'Hair scalp shell must not poke through sculpted ear concha');

    // Verify outward triangle winding so DoubleSide PBR lighting never flips hair normals to grey
    const idxAttr = geom.getIndex();
    assert.ok(idxAttr !== null);
    let outwardFaces = 0;
    let sampledFaces = 0;
    const va = new THREE.Vector3();
    const vb = new THREE.Vector3();
    const vc = new THREE.Vector3();
    const e1 = new THREE.Vector3();
    const e2 = new THREE.Vector3();
    const fn = new THREE.Vector3();
    const centroid = new THREE.Vector3();
    for (let t = 0; t < idxAttr.count; t += 18) {
      const ia = idxAttr.getX(t);
      const ib = idxAttr.getX(t + 1);
      const ic = idxAttr.getX(t + 2);
      va.fromBufferAttribute(pos, ia);
      vb.fromBufferAttribute(pos, ib);
      vc.fromBufferAttribute(pos, ic);
      centroid.copy(va).add(vb).add(vc).multiplyScalar(1 / 3);
      // Skip deeply recessed inner skull-face shell triangles
      if (centroid.distanceTo(hc) < 0.075) continue;
      e1.subVectors(vb, va);
      e2.subVectors(vc, va);
      fn.crossVectors(e1, e2);
      if (fn.lengthSq() < 1e-12) continue;
      sampledFaces++;
      const refY = Math.max(hc.y - 0.075, Math.min(hc.y + 0.022, centroid.y));
      const outward = new THREE.Vector3(centroid.x - hc.x, centroid.y - refY, centroid.z - hc.z);
      if (fn.dot(outward) > 0) outwardFaces++;
    }
    assert.ok(
      sampledFaces > 100 && outwardFaces / sampledFaces > 0.9,
      `Expected >90% outward-wound hair faces, got ${outwardFaces}/${sampledFaces}`
    );

    // Ensure zero floating detached strands or wing outliers far outside natural head/neck silhouette
    geom.computeBoundingBox();
    const defBox = geom.boundingBox!;
    const maxAbsX = Math.max(Math.abs(defBox.min.x - hc.x), Math.abs(defBox.max.x - hc.x));
    assert.ok(
      maxAbsX < 0.118,
      `Default hair must stay grounded without floating wide wings (maxAbsX=${maxAbsX.toFixed(4)})`
    );

    // Verify hairVolume slider meaningfully scales outer silhouette width & height
    const slim = buildMergedHairGeometry(hc, 0.75);
    const full = buildMergedHairGeometry(hc, 1.35);
    assert.ok(slim && full);
    slim.computeBoundingBox();
    full.computeBoundingBox();
    const slimSize = new THREE.Vector3();
    const fullSize = new THREE.Vector3();
    slim.boundingBox!.getSize(slimSize);
    full.boundingBox!.getSize(fullSize);
    assert.ok(fullSize.x > slimSize.x + 0.012, 'Higher hairVolume widens side hair volume');
    assert.ok(fullSize.y > slimSize.y + 0.004, 'Higher hairVolume lifts crown volume');
  });

  it('maintains a smooth unified hair canopy with strictly disjoint non-overlapping accent lock tracks', () => {
    const hc = new THREE.Vector3(0, 1.572, 0.01);
    const tracks = getAccentLockTrackPositions();
    assert.ok(tracks.length >= 8, 'At least 8 sculpted outer accent tracks');

    // Verify every pair of adjacent accent tracks stays cleanly separated in 3D space (zero ribbon overlap!)
    for (const v of [0.22, 0.45, 0.72, 0.9]) {
      for (let i = 0; i < tracks.length - 1; i++) {
        const a = evaluateUnifiedHairCanopyPoint(hc, tracks[i], v, 1.0, 0.0024);
        const b = evaluateUnifiedHairCanopyPoint(hc, tracks[i + 1], v, 1.0, 0.0024);
        const gap = a.distanceTo(b);
        assert.ok(
          gap > 0.0185,
          `Adjacent accent lock tracks ${i}&${i + 1} at v=${v} must exceed lock width without overlapping (gap=${gap.toFixed(4)}m)`
        );
      }
    }

    // Verify smooth C1 continuity along the unified canopy from hairline (v=0) to nape (v=1)
    let maxStep = 0;
    let prev = evaluateUnifiedHairCanopyPoint(hc, 0, 0, 1.0, 0);
    for (let s = 1; s <= 40; s++) {
      const curr = evaluateUnifiedHairCanopyPoint(hc, 0, s / 40, 1.0, 0);
      assert.ok(Number.isFinite(curr.x) && Number.isFinite(curr.y) && Number.isFinite(curr.z));
      maxStep = Math.max(maxStep, curr.distanceTo(prev));
      prev = curr;
    }
    assert.ok(maxStep < 0.018, `Unified hair canopy must transition smoothly without cliffs (maxStep=${maxStep.toFixed(4)}m)`);
  });

  it('builds a thick solid volumetric hair mass anchored snugly behind the ears and neck', () => {
    const hc = new THREE.Vector3(0, 1.572, 0.01);
    // Entire volumetric enclosure (from upper occiput v=0.36 down to lower neck v=0.88):
    // outer-to-inner radial thickness must be solidly >= 14mm AND inner must NEVER poke outside outer!
    for (const v of [0.36, 0.46, 0.55, 0.72, 0.88]) {
      for (const u of [-1, 0, 1]) {
        const outer = evaluateUnifiedHairCanopyPoint(hc, u, v, 1.0, 0);
        const inner = evaluateInnerHairVolumePoint(hc, u, v, 1.0);
        const thickness = outer.distanceTo(inner);
        assert.ok(
          thickness >= 0.014,
          `Hair volume at u=${u}, v=${v} must be solidly thick (>=14mm), got ${(thickness * 1000).toFixed(1)}mm`
        );
        // Inner core must remain strictly closer to head/neck center than outer shell (zero poke-through!)
        const outerR = Math.hypot(outer.x - hc.x, outer.z - hc.z);
        const innerR = Math.hypot(inner.x - hc.x, inner.z - hc.z);
        assert.ok(
          innerR < outerR - 0.01,
          `Inner hair lining must stay strictly inside outer canopy at u=${u}, v=${v} (innerR=${innerR.toFixed(4)}, outerR=${outerR.toFixed(4)})`
        );
      }
    }
    // Outer lateral hair at ear height must drape OVER and IN FRONT OF the ear cleanly without ear poke-through
    const overEarOuter = evaluateUnifiedHairCanopyPoint(hc, 1, 0.56, 1.0, 0);
    assert.ok(
      Math.abs(overEarOuter.x - hc.x) >= 0.09 && overEarOuter.z > hc.z + 0.006,
      `Side/sideburn hair must cover over and in front of the ear cleanly (x=${overEarOuter.x.toFixed(4)}, z=${(overEarOuter.z - hc.z).toFixed(4)})`
    );
    // Inner lateral edge at pre-ear margin & behind-ear skull must anchor tightly without detached gap
    const preEarInner = evaluateInnerHairVolumePoint(hc, 1, 0.56, 1.0);
    assert.ok(
      Math.abs(preEarInner.x - hc.x) < 0.074,
      `Pre-ear inner volume must anchor snugly against cheek/sideburn (x=${preEarInner.x.toFixed(4)})`
    );
    const behindEarInner = evaluateInnerHairVolumePoint(hc, 0.65, 0.52, 1.0);
    assert.ok(
      behindEarInner.z < hc.z - 0.022,
      `Behind-ear inner volume must anchor snugly against skull behind ear (z=${(behindEarInner.z - hc.z).toFixed(4)})`
    );
    const neckSideInner = evaluateInnerHairVolumePoint(hc, 1, 0.82, 1.0);
    assert.ok(
      Math.abs(neckSideInner.x - hc.x) < 0.062,
      `Neck-side inner volume must hug neck closely without floating gap (x=${neckSideInner.x.toFixed(4)})`
    );
  });

  it('seals hair tips and bottom corners watertightly (zero hollow slit) with lifted 2C-3A crown volume', () => {
    const hc = new THREE.Vector3(0, 1.572, 0.01);
    const sSamples = [0, 0.2, 0.4, 0.6, 0.8, 1.0];

    // 1. Exact bit-for-bit corner closure between Lateral Roll (v=1) and Bottom Hem Cap (u=±1)
    for (const side of [-1, 1] as const) {
      for (const s of sSamples) {
        const rollPt = evaluateHairEnclosureBoundaryPoint(hc, side, 1.0, s, 1.0);
        const capPt = evaluateHairBottomCapPoint(hc, side, s, 1.0);
        const gap = rollPt.distanceTo(capPt);
        assert.ok(
          gap < 1e-6,
          `Hair bottom corner (side=${side}, s=${s}) must be 100% watertight with zero slit (gap=${gap.toExponential(2)}m)`
        );
      }
    }

    // 2. Exact hem closure along entire bottom edge: s=0 matches outer canopy, s=1 matches inner lining
    for (const u of [-1, -0.65, -0.25, 0, 0.25, 0.65, 1]) {
      const capOuter = evaluateHairBottomCapPoint(hc, u, 0, 1.0);
      const canopyBottom = evaluateUnifiedHairCanopyPoint(hc, u, 1.0, 1.0, 0);
      assert.ok(
        capOuter.distanceTo(canopyBottom) < 1e-6,
        `Bottom cap outer seam at u=${u} must weld seamlessly to outer canopy`
      );

      const capInner = evaluateHairBottomCapPoint(hc, u, 1.0, 1.0);
      const liningBottom = evaluateInnerHairVolumePoint(hc, u, 1.0, 1.0);
      assert.ok(
        capInner.distanceTo(liningBottom) < 1e-6,
        `Bottom cap inner seam at u=${u} must weld seamlessly to inner lining`
      );
    }

    // 3. Verify balanced natural 2C-3A crown loft (neither flat/"lepek" nor overly tall!) & bouncy side volume
    const geom = buildMergedHairGeometry(hc, 1.0);
    assert.ok(geom !== null);
    geom.computeBoundingBox();
    const box = geom.boundingBox!;
    const crownLiftOverSkull = box.max.y - (hc.y + 0.104);
    assert.ok(
      crownLiftOverSkull >= 0.011 && crownLiftOverSkull <= 0.022,
      `Hair crown must have natural balanced loft (11..22mm over skull top, not flat and not too tall), got ${(crownLiftOverSkull * 1000).toFixed(1)}mm`
    );
    const maxAbsX = Math.max(Math.abs(box.min.x - hc.x), Math.abs(box.max.x - hc.x));
    assert.ok(
      maxAbsX >= 0.098 && maxAbsX < 0.118,
      `Hair side volume must frame head lushly without flat hugging or floating wings (maxAbsX=${maxAbsX.toFixed(4)}m)`
    );
  });
});

describe('PBR material specs and Chuck 70 shoe UV mapping', () => {
  it('keeps all PBR specifications within physically valid ranges', () => {
    for (const [name, spec] of Object.entries(PBR_SPECS)) {
      assert.ok(spec.roughness >= 0 && spec.roughness <= 1, `${name} roughness`);
      assert.ok(spec.exportRoughness >= 0 && spec.exportRoughness <= 1, `${name} exportRoughness`);
      assert.ok(spec.metalness >= 0 && spec.metalness <= 1, `${name} metalness`);
      assert.ok(spec.bumpScale >= 0 && spec.bumpScale <= 0.02, `${name} bumpScale`);
      assert.ok(spec.envMapIntensity >= 0 && spec.envMapIntensity <= 2.5, `${name} envMapIntensity`);
    }
    assert.ok(PBR_SPECS.hardwareMetal.metalness > 0.8);
    assert.ok(PBR_SPECS.faceSkin.metalness === 0);
    assert.ok((PBR_SPECS.shoeRubberSole.clearcoat ?? 0) > 0);
  });

  it('computes centered, equirectangular-compensated face photo placement', () => {
    const rect = computeFacePhotoRect(1024, 1024, 1000, 1333, 1.0, 0);
    assert.ok(Math.abs(rect.drawX + rect.drawW * 0.5 - 512) < 1e-6);
    assert.ok(Math.abs(rect.drawH / rect.drawW - 1.333 * 1.18) < 1e-3);
    const shifted = computeFacePhotoRect(1024, 1024, 1000, 1333, 1.0, 10);
    assert.ok(shifted.drawY > rect.drawY);
  });

  it('separates Chuck 70 canvas upper, vulcanized rubber sole, and cotton laces with normalized UVs', () => {
    const rig = createHumanoidSkeleton(1.0, 1.0);
    const shoes = buildMergedShoesGeometry(rig, 1.0, 1.0);
    assert.ok(shoes.upperGeo !== null);
    assert.ok(shoes.soleGeo !== null);
    assert.ok(shoes.laceGeo !== null);
    assert.ok(shoes.sockGeo !== null);
    assert.ok(shoes.hardwareParts.length > 0);

    for (const geo of [shoes.upperGeo, shoes.soleGeo]) {
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i);
        const v = uv.getY(i);
        assert.ok(Number.isFinite(u) && Number.isFinite(v));
        assert.ok(u >= -1e-4 && u <= 1.0001, `u out of bounds: ${u}`);
        assert.ok(v >= -1e-4 && v <= 1.0001, `v out of bounds: ${v}`);
      }
    }
    const laceUv = shoes.laceGeo.attributes.uv;
    for (let i = 0; i < laceUv.count; i++) {
      assert.ok(Number.isFinite(laceUv.getX(i)) && Number.isFinite(laceUv.getY(i)));
    }

    // Verify zero floating shoelaces: perpendicular distance from sloped upper surface must stay <= 6mm
    const upperSpecs = getShoeUpperRingSpecs(1.0);
    const leftFx = rig.boneDefs[BONE_IDX.LeftFoot].pos.x;
    const rightFx = rig.boneDefs[BONE_IDX.RightFoot].pos.x;
    const lacePos = shoes.laceGeo.attributes.position;
    let maxNormalGap = 0;
    for (let i = 0; i < lacePos.count; i++) {
      const vx = lacePos.getX(i);
      const vy = lacePos.getY(i);
      const vz = lacePos.getZ(i);
      const isLeft = vx >= 0;
      const fx = isLeft ? leftFx : rightFx;
      const surf = sampleShoeUpperFrontSurface(upperSpecs, fx, vy, vx - fx, isLeft ? 1 : -1);
      const normalGap = Math.abs(
        (vx - surf.point.x) * surf.normal.x +
          (vy - surf.point.y) * surf.normal.y +
          (vz - surf.point.z) * surf.normal.z
      );
      if (normalGap > maxNormalGap) maxNormalGap = normalGap;
    }
    assert.ok(
      maxNormalGap <= 0.006,
      `Shoelace floats too far from upper surface: ${maxNormalGap.toFixed(4)}m`
    );

    // Verify anatomical left/right Chuck 70 medial arch asymmetry & exact mirror parity
    const leftMedial = evaluateChuck70LastShape(1, 0, 1, 0).rxMul;
    const leftLateral = evaluateChuck70LastShape(-1, 0, 1, 0).rxMul;
    const rightMedial = evaluateChuck70LastShape(-1, 0, -1, 0).rxMul;
    const rightLateral = evaluateChuck70LastShape(1, 0, -1, 0).rxMul;
    assert.ok(leftMedial < leftLateral, 'Medial arch waist tucks inward compared to lateral side');
    assert.ok(Math.abs(leftMedial - rightMedial) < 1e-6, 'Left and right shoes mirror medially');
    assert.ok(Math.abs(leftLateral - rightLateral) < 1e-6, 'Left and right shoes mirror laterally');

    // Verify 6 pairs of eyelets + 2 medial vents + 2 aglet tips per shoe = 32 hardware parts
    assert.equal(shoes.hardwareParts.length, 32);

    // Verify outward vertex normals on glossy toe cap (+Y/+Z) and rear heel license plate (-Z)
    const solePos = shoes.soleGeo.attributes.position;
    const soleNorm = shoes.soleGeo.attributes.normal;
    let toeCapCount = 0;
    let toeCapOutward = 0;
    let heelPlateCount = 0;
    let heelPlateOutward = 0;
    for (let i = 0; i < solePos.count; i++) {
      const y = solePos.getY(i);
      const z = solePos.getZ(i);
      const ny = soleNorm.getY(i);
      const nz = soleNorm.getZ(i);
      if (y > 0.028 && z > 0.13) {
        toeCapCount++;
        if (ny > 0 && nz > 0) toeCapOutward++;
      }
      if (y > 0.008 && y < 0.02 && z < -0.059) {
        heelPlateCount++;
        if (nz < -0.5) heelPlateOutward++;
      }
    }
    assert.ok(toeCapCount > 20, 'Toe cap vertices present');
    assert.ok(toeCapOutward / toeCapCount > 0.95, 'Toe cap normals face outward (+Y/+Z)');
    assert.ok(heelPlateCount > 10, 'Heel license plate vertices present');
    assert.ok(heelPlateOutward / heelPlateCount > 0.95, 'Heel plate normals face outward (-Z)');
  });
});

describe('selvedge denim pants cuffs, watertightness & red-line selvedge', () => {
  it('interlocks trouser leg and rolled cuff watertightly with zero top-cuff gap and identical ankle skinning', () => {
    const rig = createHumanoidSkeleton(1.0, 1.0);
    const pants = buildMergedPantsGeometry(rig, 1.0, 1.0);
    assert.ok(pants.jeansGeo !== null);
    assert.ok(pants.cuffGeo !== null);
    assert.ok(pants.selvedgeRedGeo !== null);
    assert.equal(pants.hardwareParts.length, 7, '1 shank button + 6 pocket rivets');

    const pAnkleL = rig.boneDefs[BONE_IDX.LeftFoot].pos;
    const cuffMetrics = getPantsCuffMetrics(pAnkleL.y, 1.0, 1.0);

    // 1. Watertight parametric interlock: leg descends deep inside cuff & cuff inner lip tucks inside leg
    assert.ok(
      cuffMetrics.legBottomInsideY <= cuffMetrics.cuffBotY + 0.003,
      'Trouser leg extends down inside rolled cuff to eliminate level side-view sock gap'
    );
    assert.ok(
      cuffMetrics.cuffInnerTopRx < cuffMetrics.legRxAtCuffTop - 0.002,
      'Cuff top inner lip tucks strictly inside trouser leg outer radius'
    );
    assert.ok(
      cuffMetrics.cuffOuterMaxRx - cuffMetrics.legRxAtCuffTop <= 0.006,
      'Cuff fabric thickness stays sleek and tailored (<= 6mm)'
    );

    // 2. Verify actual trouser geometry reaches down inside the cuff on both legs
    const jeansPos = pants.jeansGeo.attributes.position;
    let minLeftLegY = Infinity;
    let minRightLegY = Infinity;
    for (let i = 0; i < jeansPos.count; i++) {
      const x = jeansPos.getX(i);
      const y = jeansPos.getY(i);
      if (x > 0.03 && y < minLeftLegY) minLeftLegY = y;
      if (x < -0.03 && y < minRightLegY) minRightLegY = y;
    }
    assert.ok(minLeftLegY <= cuffMetrics.cuffBotY + 0.003, 'Left trouser leg descends inside cuff');
    assert.ok(minRightLegY <= cuffMetrics.cuffBotY + 0.003, 'Right trouser leg descends inside cuff');

    // 3. Verify identical ankle skinning weights at cuffTopY across leg, cuff, and selvedge ribbons
    const sampleBoneWeight = (geo: THREE.BufferGeometry, targetBone: number, isLeft: boolean) => {
      const pos = geo.attributes.position;
      const si = geo.attributes.skinIndex;
      const sw = geo.attributes.skinWeight;
      let sum = 0;
      let count = 0;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        if ((isLeft ? x > 0.04 : x < -0.04) && Math.abs(y - cuffMetrics.cuffTopY) < 0.005) {
          let w = 0;
          for (let k = 0; k < 4; k++) {
            const bi = k === 0 ? si.getX(i) : k === 1 ? si.getY(i) : k === 2 ? si.getZ(i) : si.getW(i);
            const bw = k === 0 ? sw.getX(i) : k === 1 ? sw.getY(i) : k === 2 ? sw.getZ(i) : sw.getW(i);
            if (bi === targetBone) w += bw;
          }
          sum += w;
          count++;
        }
      }
      assert.ok(count > 4, 'Sampled vertices near cuffTopY');
      return sum / count;
    };

    const leftLegW = sampleBoneWeight(pants.jeansGeo, BONE_IDX.LeftLeg, true);
    const leftCuffW = sampleBoneWeight(pants.cuffGeo, BONE_IDX.LeftLeg, true);
    const leftRedW = sampleBoneWeight(pants.selvedgeRedGeo, BONE_IDX.LeftLeg, true);
    assert.ok(Math.abs(leftLegW - leftCuffW) < 1e-4, 'Left leg & cuff share identical skinning at cuffTopY');
    assert.ok(Math.abs(leftLegW - leftRedW) < 1e-4, 'Left leg & selvedge share identical skinning at cuffTopY');

    // 4. Verify twin red-line selvedge ribbons sit strictly on lateral outseams with outward normals
    const redPos = pants.selvedgeRedGeo.attributes.position;
    const redNorm = pants.selvedgeRedGeo.attributes.normal;
    let leftRedCount = 0;
    let rightRedCount = 0;
    let wallCount = 0;
    let wallOutwardCount = 0;
    let allAwayFromCoreCount = 0;
    const cuffMidY = (cuffMetrics.cuffBotY + cuffMetrics.cuffTopY) * 0.5;
    for (let i = 0; i < redPos.count; i++) {
      const x = redPos.getX(i);
      const y = redPos.getY(i);
      const nx = redNorm.getX(i);
      const ny = redNorm.getY(i);
      const isLeft = x > pAnkleL.x + 0.04;
      const isRight = x < -pAnkleL.x - 0.04;
      if (isLeft) leftRedCount++;
      else if (isRight) rightRedCount++;
      const sgn = isLeft ? 1 : -1;
      if (y > cuffMetrics.cuffBotY + 0.005 && y < cuffMetrics.cuffTopY - 0.004) {
        wallCount++;
        if (nx * sgn > 0.5) wallOutwardCount++;
      }
      // Every vertex normal (wall + top crown + bottom fold) must face away from cuff core
      const radialOut = nx * sgn;
      const verticalOut = y >= cuffMidY ? ny : -ny;
      if (radialOut > 0.05 || verticalOut > 0.15) allAwayFromCoreCount++;
    }
    assert.ok(leftRedCount > 60 && rightRedCount > 60, 'Twin red selvedge ribbons on both lateral outseams');
    assert.equal(leftRedCount, rightRedCount, 'Exact left/right mirror vertex symmetry on selvedge ribbons');
    assert.ok(wallCount > 80, 'Sampled vertical outer wall vertices on selvedge ribbons');
    assert.equal(wallOutwardCount, wallCount, '100% of vertical selvedge wall normals point strictly outward laterally');
    assert.equal(
      allAwayFromCoreCount,
      leftRedCount + rightRedCount,
      '100% of selvedge ribbon vertices (including top/bottom folds) face outward with zero inverted winding'
    );

    // 5. Verify leather patch normals point outward (-Z) & finite normalized UVs across all pants meshes
    const patchNorm = pants.patchGeo.attributes.normal;
    let patchOut = 0;
    for (let i = 0; i < patchNorm.count; i++) {
      if (patchNorm.getZ(i) < -0.5) patchOut++;
    }
    assert.ok(patchOut / patchNorm.count > 0.95, 'Leather patch normals face outward (-Z)');

    for (const geo of [pants.jeansGeo, pants.cuffGeo, pants.selvedgeRedGeo, pants.patchGeo]) {
      const uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) {
        const u = uv.getX(i);
        const v = uv.getY(i);
        assert.ok(Number.isFinite(u) && Number.isFinite(v));
        assert.ok(u >= -1e-4 && u <= 1.0001, `pants UV u out of bounds: ${u}`);
        assert.ok(v >= -1e-4 && v <= 1.0001, `pants UV v out of bounds: ${v}`);
      }
    }
  });
});

describe('embedded glTF 2.0 animation clips', () => {
  it('bakes seamless looping skeletal & morph tracks with unit hemisphere-continuous quaternions', () => {
    const rig = createHumanoidSkeleton(1.0, 1.0);
    const bindPositions = rig.bones.map((b) => b.position.clone());
    const baked = buildGltfAnimationClipsData(
      ANIMATION_CLIP_IDS,
      bindPositions,
      1.0,
      DEFAULT_AVATAR_STATE.morphs
    );
    assert.equal(baked.length, ANIMATION_CLIP_CATALOG.length);

    for (const clip of baked) {
      const n = clip.times.length;
      assert.ok(n >= 13, `${clip.name} has enough keyframes`);
      assert.equal(clip.times[0], 0);
      assert.ok(Math.abs(clip.times[n - 1] - clip.duration) < 1e-5);
      for (let i = 1; i < n; i++) {
        assert.ok(clip.times[i] > clip.times[i - 1], `${clip.name} strictly increasing times`);
      }

      // Loop closure on Hips translation
      for (let c = 0; c < 3; c++) {
        assert.ok(
          Math.abs(clip.hipTranslations[c] - clip.hipTranslations[(n - 1) * 3 + c]) < 1e-5,
          `${clip.name} hip loop closure`
        );
      }

      // Unit length & hemisphere continuity on every bone quaternion track
      assert.ok(clip.boneRotations.length >= 6, `${clip.name} animates multiple bones`);
      for (const track of clip.boneRotations) {
        assert.equal(track.values.length, n * 4);
        for (let f = 0; f < n; f++) {
          const qx = track.values[f * 4];
          const qy = track.values[f * 4 + 1];
          const qz = track.values[f * 4 + 2];
          const qw = track.values[f * 4 + 3];
          const len = Math.hypot(qx, qy, qz, qw);
          assert.ok(Math.abs(len - 1.0) < 1e-4, `${clip.name} unit quaternion`);
          if (f > 0) {
            const dot =
              qx * track.values[(f - 1) * 4] +
              qy * track.values[(f - 1) * 4 + 1] +
              qz * track.values[(f - 1) * 4 + 2] +
              qw * track.values[(f - 1) * 4 + 3];
            assert.ok(dot >= -1e-5, `${clip.name} hemisphere continuity`);
          }
        }
      }

      // Morph weights normalized within [0, 1]
      assert.equal(clip.morphWeights.length, n * MORPH_TARGET_NAMES.length);
      for (let i = 0; i < clip.morphWeights.length; i++) {
        assert.ok(clip.morphWeights[i] >= 0 && clip.morphWeights[i] <= 1);
      }
    }

    // Spot-check Walk_Cycle swings opposite legs symmetrically
    const walkQuarter = evaluateAvatarAnimationClip('Walk_Cycle', 0.3, 1.0, DEFAULT_AVATAR_STATE.morphs);
    const lHip = walkQuarter.rot[BONE_IDX.LeftUpLeg]?.[0] ?? 0;
    const rHip = walkQuarter.rot[BONE_IDX.RightUpLeg]?.[0] ?? 0;
    assert.ok(lHip * rHip < 0, 'Walk_Cycle swings left and right thighs in opposition');

    // Verify Wave_Hello keeps shoulder & upper arm within safe anatomical bounds (never over-abducted/broken!)
    const evalWaveWorld = (tSec: number) => {
      const skel = createHumanoidSkeleton(1.0, 1.0);
      const frame = evaluateAvatarAnimationClip('Wave_Hello', tSec, 1.0, DEFAULT_AVATAR_STATE.morphs);
      skel.bones[BONE_IDX.Hips].position.add(new THREE.Vector3(...frame.hipOffset));
      for (const [k, r] of Object.entries(frame.rot)) {
        if (r) skel.bones[Number(k)].rotation.set(r[0], r[1], r[2], 'XYZ');
      }
      skel.bones[BONE_IDX.Hips].updateMatrixWorld(true);
      return {
        frame,
        shoulder: skel.bones[BONE_IDX.RightArm].getWorldPosition(new THREE.Vector3()),
        elbow: skel.bones[BONE_IDX.RightForeArm].getWorldPosition(new THREE.Vector3()),
        wrist: skel.bones[BONE_IDX.RightHand].getWorldPosition(new THREE.Vector3()),
        head: skel.bones[BONE_IDX.Head].getWorldPosition(new THREE.Vector3()),
      };
    };

    const waveMid = evalWaveWorld(1.0);
    const rShZ = waveMid.frame.rot[BONE_IDX.RightShoulder]?.[2] ?? 0;
    const rArmZ = waveMid.frame.rot[BONE_IDX.RightArm]?.[2] ?? 0;
    const rHand = waveMid.frame.rot[BONE_IDX.RightHand] ?? [0, 0, 0];
    const handQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(rHand[0], rHand[1], rHand[2], 'XYZ'));
    const wristAngleDeg = (2 * Math.acos(Math.min(1, Math.abs(handQ.w))) * 180) / Math.PI;
    assert.ok(
      Math.abs(rShZ) <= 0.12 && rArmZ >= -0.5,
      `Wave_Hello shoulder/upper-arm abduction must stay relaxed without breaking shoulder (rShZ=${rShZ.toFixed(3)}, rArmZ=${rArmZ.toFixed(3)})`
    );
    assert.ok(
      wristAngleDeg <= 12 && Math.abs(rHand[1]) <= 0.12,
      `Wave_Hello wrist must stay straight and unbroken with zero candy-wrapper twist (wristAngleDeg=${wristAngleDeg.toFixed(1)}, rHandY=${rHand[1].toFixed(3)})`
    );
    assert.ok(
      waveMid.elbow.y < waveMid.shoulder.y - 0.12,
      `Wave_Hello elbow must remain comfortably below shoulder height (elbowY=${waveMid.elbow.y.toFixed(3)}, shoulderY=${waveMid.shoulder.y.toFixed(3)})`
    );
    assert.ok(
      waveMid.wrist.y > waveMid.elbow.y + 0.12 && waveMid.wrist.y < waveMid.head.y + 0.05,
      `Wave_Hello hand must wave naturally around chest-to-head level without over-lifting (wristY=${waveMid.wrist.y.toFixed(3)}, elbowY=${waveMid.elbow.y.toFixed(3)}, headY=${waveMid.head.y.toFixed(3)})`
    );

    // Peak wave-in (~0.75s) vs peak wave-out (~1.28s) for calm 2-cycle wave pacing
    const waveIn = evalWaveWorld(0.75);
    const waveOut = evalWaveWorld(1.28);
    assert.ok(
      Math.abs(waveIn.wrist.x - waveOut.wrist.x) > 0.1,
      `Wave_Hello wrist must sweep clearly side-to-side along X during the wave window (dx=${Math.abs(waveIn.wrist.x - waveOut.wrist.x).toFixed(3)})`
    );

    // Verify ALL 5 clips keep both wrists anatomically straight & unbroken (zero candy-wrapper twist!)
    for (const clipId of ANIMATION_CLIP_IDS) {
      const dur = ANIMATION_CLIP_MAP[clipId].duration;
      for (const frac of [0.15, 0.35, 0.55, 0.75]) {
        const fr = evaluateAvatarAnimationClip(clipId, dur * frac, 1.0, DEFAULT_AVATAR_STATE.morphs);
        for (const hIdx of [BONE_IDX.LeftHand, BONE_IDX.RightHand]) {
          const r = fr.rot[hIdx];
          if (!r) continue;
          const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(r[0], r[1], r[2], 'XYZ'));
          const deg = (2 * Math.acos(Math.min(1, Math.abs(q.w))) * 180) / Math.PI;
          assert.ok(
            deg <= 12 && Math.abs(r[1]) <= 0.12,
            `${clipId} hand bone ${hIdx} must stay straight without twist (deg=${deg.toFixed(1)}, ry=${r[1].toFixed(3)})`
          );
        }
      }
    }

    // Verify Sit_Idle rests both hands comfortably over the thighs (never floating wide outside hips)
    const sitSkel = createHumanoidSkeleton(1.0, 1.0);
    const sitFr = evaluateAvatarAnimationClip('Sit_Idle', 1.0, 1.0, DEFAULT_AVATAR_STATE.morphs);
    sitSkel.bones[BONE_IDX.Hips].position.add(new THREE.Vector3(...sitFr.hipOffset));
    for (const [k, r] of Object.entries(sitFr.rot)) {
      if (r) sitSkel.bones[Number(k)].rotation.set(r[0], r[1], r[2], 'XYZ');
    }
    sitSkel.bones[BONE_IDX.Hips].updateMatrixWorld(true);
    const sitLWr = sitSkel.bones[BONE_IDX.LeftHand].getWorldPosition(new THREE.Vector3());
    const sitRWr = sitSkel.bones[BONE_IDX.RightHand].getWorldPosition(new THREE.Vector3());
    const sitLKn = sitSkel.bones[BONE_IDX.LeftLeg].getWorldPosition(new THREE.Vector3());
    assert.ok(
      Math.abs(sitLWr.x) < 0.19 && Math.abs(sitRWr.x) < 0.19 && sitLWr.y > sitLKn.y + 0.08,
      `Sit_Idle hands must rest naturally over thighs (lWr=${sitLWr.x.toFixed(2)},${sitLWr.y.toFixed(2)} knY=${sitLKn.y.toFixed(2)})`
    );

    // Verify Talk_Express raises both forearms naturally in front of torso for conversational gesturing
    const talkSkel = createHumanoidSkeleton(1.0, 1.0);
    const talkFr = evaluateAvatarAnimationClip('Talk_Express', 1.1, 1.0, DEFAULT_AVATAR_STATE.morphs);
    talkSkel.bones[BONE_IDX.Hips].position.add(new THREE.Vector3(...talkFr.hipOffset));
    for (const [k, r] of Object.entries(talkFr.rot)) {
      if (r) talkSkel.bones[Number(k)].rotation.set(r[0], r[1], r[2], 'XYZ');
    }
    talkSkel.bones[BONE_IDX.Hips].updateMatrixWorld(true);
    const talkLWr = talkSkel.bones[BONE_IDX.LeftHand].getWorldPosition(new THREE.Vector3());
    const talkRWr = talkSkel.bones[BONE_IDX.RightHand].getWorldPosition(new THREE.Vector3());
    assert.ok(
      talkLWr.z > 0.22 && talkRWr.z > 0.22 && talkLWr.y > 1.05 && talkRWr.y > 1.05,
      `Talk_Express hands must gesture warmly forward at chest/waist level (lWrZ=${talkLWr.z.toFixed(2)}, lWrY=${talkLWr.y.toFixed(2)})`
    );
  });

  it('serializes glTF 2.0 binary .glb with valid animations, channels, samplers, and morph weights', async () => {
    const skel = createHumanoidSkeleton(1.0, 1.0);
    const bindPositions = skel.bones.map((b) => b.position.clone());
    const headGeo = new THREE.BoxGeometry(0.1, 0.1, 0.1);
    const vCount = headGeo.attributes.position.count;
    const si = new Uint16Array(vCount * 4);
    const sw = new Float32Array(vCount * 4);
    for (let i = 0; i < vCount; i++) {
      si[i * 4] = BONE_IDX.Head;
      sw[i * 4] = 1.0;
    }
    headGeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    headGeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    headGeo.morphAttributes.position = MORPH_TARGET_NAMES.map((name) => {
      const attr = new THREE.Float32BufferAttribute(new Float32Array(vCount * 3), 3);
      attr.name = name;
      return attr;
    });
    const headMesh = new THREE.SkinnedMesh(
      headGeo,
      new THREE.MeshStandardMaterial({ name: 'TestFace' })
    );
    headMesh.name = 'Head_Sculpted';
    headMesh.updateMorphTargets();
    headMesh.bind(skel.skeleton, new THREE.Matrix4());

    const rigData: RigData = {
      bones: skel.bones,
      boneDefs: skel.boneDefs,
      boneInverses: skel.boneInverses,
      skeleton: skel.skeleton,
      bindPositions,
      aPoseRad: skel.aPoseRad,
      skinnedMeshes: [headMesh],
      headMesh,
      hRatio: 1.0,
    };

    const glb = await buildRiggedGLBArrayBuffer(rigData, DEFAULT_AVATAR_STATE);
    const dv = new DataView(glb);
    assert.equal(dv.getUint32(0, true), 0x46546c67, 'glTF magic header');
    assert.equal(dv.getUint32(4, true), 2, 'glTF version 2');
    const jsonLen = dv.getUint32(12, true);
    const jsonStr = new TextDecoder().decode(new Uint8Array(glb, 20, jsonLen));
    const json = JSON.parse(jsonStr) as {
      animations: Array<{
        name: string;
        channels: Array<{ sampler: number; target: { node: number; path: string } }>;
        samplers: Array<{ input: number; interpolation: string; output: number }>;
      }>;
      accessors: Array<{ type: string; count: number; min?: number[]; max?: number[]; bufferView: number }>;
      bufferViews: Array<{ target?: number }>;
    };

    assert.equal(json.animations.length, 5);
    assert.deepEqual(
      json.animations.map((a) => a.name),
      [...ANIMATION_CLIP_IDS]
    );

    for (const anim of json.animations) {
      assert.equal(anim.channels.length, anim.samplers.length);
      assert.ok(anim.channels.some((c) => c.target.node === 1 && c.target.path === 'translation'));
      assert.ok(anim.channels.some((c) => c.target.path === 'rotation'));
      assert.ok(anim.channels.some((c) => c.target.path === 'weights'));

      for (const s of anim.samplers) {
        const inAcc = json.accessors[s.input];
        assert.equal(inAcc.type, 'SCALAR');
        assert.ok(Array.isArray(inAcc.min) && inAcc.min[0] === 0);
        assert.ok(Array.isArray(inAcc.max) && inAcc.max[0] > 0);
        assert.equal(json.bufferViews[inAcc.bufferView].target, undefined);
      }
    }
  });
});

describe('anatomical limbs, shoulders, hands & 10 sculpted fingernails', () => {
  it('builds seamless shoulder-to-arm-to-hand anatomy with unified wrist skinning and 10 outward-facing 3D fingernails', () => {
    const hRatio = 1.0;
    const wFactor = 0.9;
    const rig = createHumanoidSkeleton(hRatio, wFactor);
    const headCenter = new THREE.Vector3(0, 1.572 * hRatio, 0.01);

    // 1. Verify unified wrist-hand skinning continuity (zero shear across wrist crease!)
    const pShL = rig.boneDefs[BONE_IDX.LeftArm].pos;
    const pElL = rig.boneDefs[BONE_IDX.LeftForeArm].pos;
    const pWrL = rig.boneDefs[BONE_IDX.LeftHand].pos;
    const dirUpL = pElL.clone().sub(pShL).normalize();
    const dirLowL = pWrL.clone().sub(pElL).normalize();
    const leftBones = {
      shoulder: BONE_IDX.LeftShoulder,
      arm: BONE_IDX.LeftArm,
      foreArm: BONE_IDX.LeftForeArm,
      hand: BONE_IDX.LeftHand,
    };

    const getHandWeight = (pt: THREE.Vector3) => {
      const pairs = computeArmLimbWeights(pt.x, pt.y, pt.z, pShL, pElL, pWrL, dirUpL, dirLowL, leftBones);
      const found = pairs.find(([idx]) => idx === BONE_IDX.LeftHand);
      return found ? found[1] : 0;
    };

    const wForeSide = getHandWeight(pWrL.clone().addScaledVector(dirLowL, -0.002));
    const wPalmSide = getHandWeight(pWrL.clone().addScaledVector(dirLowL, +0.002));
    const wMidPalm = getHandWeight(pWrL.clone().addScaledVector(dirLowL, +0.04));
    const wMidFore = getHandWeight(pWrL.clone().addScaledVector(dirLowL, -0.08));
    assert.ok(Math.abs(wForeSide - wPalmSide) < 0.15, 'Wrist skinning transitions smoothly across pWrist without shear');
    assert.ok(wMidPalm > 0.99, 'Palm, fingers, and fingernails are 100% locked to Hand bone');
    assert.ok(wMidFore < 0.01, 'Mid-forearm has zero Hand bone pull');

    // 2. Verify hand builder emits palm + 5 digits (6 skin parts) and 5 distinct nail plates per hand
    const leftHand = buildOrganicHandGeometry(pShL, pElL, pWrL, dirUpL, dirLowL, 1, hRatio, wFactor, leftBones);
    assert.equal(leftHand.skinParts.length, 6, 'Hand has 1 sculpted palm + 4 fingers + 1 opposable thumb');
    assert.equal(leftHand.nailParts.length, 5, 'Hand has exactly 5 sculpted 3D fingernails (4 fingers + 1 thumb)');

    // 3. Verify merged bare-arm & jacket-arm body skin + 10 fingernails
    const bareBody = buildMergedBodySkinGeometry(rig, headCenter, hRatio, wFactor, 1.0, false);
    const jacketBody = buildMergedBodySkinGeometry(rig, headCenter, hRatio, wFactor, 1.0, true);
    assert.ok(bareBody.skinGeo && bareBody.nailsGeo, 'Bare body returns skinGeo and nailsGeo');
    assert.ok(jacketBody.skinGeo && jacketBody.nailsGeo, 'Jacket body returns skinGeo and nailsGeo');
    assert.ok(
      bareBody.skinGeo.attributes.position.count > jacketBody.skinGeo.attributes.position.count,
      'Bare body includes full sculpted upper arm & deltoid geometry'
    );

    // 4. Verify all 10 fingernails: exact L/R symmetry, 100% outward dorsal normals, locked to Hand bone, finite UVs
    const nailPos = bareBody.nailsGeo.attributes.position;
    const nailNorm = bareBody.nailsGeo.attributes.normal;
    const nailUv = bareBody.nailsGeo.attributes.uv;
    const nailSi = bareBody.nailsGeo.attributes.skinIndex;
    const nailSw = bareBody.nailsGeo.attributes.skinWeight;

    let leftNailVerts = 0;
    let rightNailVerts = 0;
    let stronglyOutwardVerts = 0;
    let invertedVerts = 0;
    let handLockedVerts = 0;

    // Dorsal direction on Left hand points (+X, +Y/-Y depending on curl); thumbnails also face +Z
    for (let i = 0; i < nailPos.count; i++) {
      const x = nailPos.getX(i);
      const nx = nailNorm.getX(i);
      const ny = nailNorm.getY(i);
      const nz = nailNorm.getZ(i);
      const u = nailUv.getX(i);
      const v = nailUv.getY(i);
      assert.ok(Number.isFinite(u) && Number.isFinite(v) && u >= -1e-4 && u <= 1.0001 && v >= -1e-4 && v <= 1.0001);

      const isLeft = x > 0;
      if (isLeft) leftNailVerts++;
      else rightNailVerts++;

      const sgn = isLeft ? 1 : -1;
      if (nx * sgn > 0.15 || ny > 0.2 || nz > 0.2) stronglyOutwardVerts++;
      if (nx * sgn < -0.25 && nz < 0.0) invertedVerts++;

      // Check Hand bone weight
      const targetHandBone = isLeft ? BONE_IDX.LeftHand : BONE_IDX.RightHand;
      let wH = 0;
      for (let k = 0; k < 4; k++) {
        const bi = k === 0 ? nailSi.getX(i) : k === 1 ? nailSi.getY(i) : k === 2 ? nailSi.getZ(i) : nailSi.getW(i);
        const bw = k === 0 ? nailSw.getX(i) : k === 1 ? nailSw.getY(i) : k === 2 ? nailSw.getZ(i) : nailSw.getW(i);
        if (bi === targetHandBone) wH += bw;
      }
      if (wH > 0.99) handLockedVerts++;
    }

    assert.equal(leftNailVerts, rightNailVerts, 'Exact left/right mirror vertex symmetry across all 10 fingernails');
    assert.ok(leftNailVerts === 5 * 9 * 9, 'Each hand has 5 curved 9x9-vertex fingernail plates');
    assert.ok(
      stronglyOutwardVerts / nailPos.count > 0.96,
      'Over 96% of fingernail vertices face strongly outward dorsally'
    );
    assert.equal(invertedVerts, 0, 'Zero inverted backface vertices on any fingernail');
    assert.equal(handLockedVerts, nailPos.count, '100% of fingernail vertices are rigidly skinned to Hand bone');

    // 5. Verify inner shirt shoulder & sleeve geometry builds cleanly with finite vertices
    const shirtGeo = buildMergedInnerShirtGeometry(rig, hRatio, wFactor, false);
    assert.ok(shirtGeo && shirtGeo.attributes.position.count > 400);
    const sPos = shirtGeo.attributes.position;
    for (let i = 0; i < sPos.count; i++) {
      assert.ok(Number.isFinite(sPos.getX(i)) && Number.isFinite(sPos.getY(i)) && Number.isFinite(sPos.getZ(i)));
    }
  });
});

describe('sculpted human craniofacial anatomy & 5 morph targets', () => {
  it('sculpts recessed orbits, crisp nasal projection with subnasale undercut, full lips & defined chin', () => {
    const hc = new THREE.Vector3(0, 1.572, 0.01);
    const head = createSculptedHeadWithMorphs(hc, 1.0);
    const pos = head.attributes.position;
    const sw = head.attributes.skinWeight;

    // Helper: average Z of front-facing outer skin vertices within a tight anatomical landmark window
    const outerSkinCount = Math.min(pos.count, (96 + 1) * (72 + 1));
    const sampleAvgZ = (xMin: number, xMax: number, yMin: number, yMax: number) => {
      let sum = 0;
      let count = 0;
      for (let i = 0; i < outerSkinCount; i++) {
        const vx = pos.getX(i) - hc.x;
        const vy = pos.getY(i) - hc.y;
        const vz = pos.getZ(i) - hc.z;
        if (vz > 0.04 && vx >= xMin && vx <= xMax && vy >= yMin && vy <= yMax) {
          sum += vz;
          count++;
        }
      }
      assert.ok(count > 0, `Expected vertices in window x:[${xMin},${xMax}] y:[${yMin},${yMax}]`);
      return sum / count;
    };

    const nasionZ = sampleAvgZ(-0.006, 0.006, 0.003, 0.009);
    const noseTipZ = sampleAvgZ(-0.007, 0.007, -0.029, -0.022);
    const subnasaleZ = sampleAvgZ(-0.007, 0.007, -0.036, -0.031);
    const browRidgeZ = sampleAvgZ(0.022, 0.036, 0.013, 0.019);
    const eyeSocketZ = sampleAvgZ(0.024, 0.036, -0.002, 0.007);
    const lowerLipZ = sampleAvgZ(-0.01, 0.01, -0.059, -0.053);
    const mentolabialZ = sampleAvgZ(-0.01, 0.01, -0.072, -0.067);
    const chinZ = sampleAvgZ(-0.01, 0.01, -0.089, -0.082);

    const upperLipZ = sampleAvgZ(-0.01, 0.01, -0.049, -0.043);
    const lateralMouthZ = sampleAvgZ(0.025, 0.036, -0.054, -0.044);

    assert.ok(
      noseTipZ > nasionZ + 0.011 && noseTipZ < nasionZ + 0.019,
      `Human nose tip must project naturally without Pinocchio/duck-beak spike (noseTipZ=${noseTipZ.toFixed(4)}, nasionZ=${nasionZ.toFixed(4)})`
    );
    assert.ok(
      subnasaleZ < noseTipZ - 0.008 && subnasaleZ > noseTipZ - 0.017,
      `Crisp but natural subnasale undercut required below nose tip (subnasaleZ=${subnasaleZ.toFixed(4)}, noseTipZ=${noseTipZ.toFixed(4)})`
    );
    assert.ok(
      eyeSocketZ < browRidgeZ - 0.0015,
      `Orbital socket must recess cleanly beneath brow ridge (eyeSocketZ=${eyeSocketZ.toFixed(4)}, browRidgeZ=${browRidgeZ.toFixed(4)})`
    );
    assert.ok(
      upperLipZ - subnasaleZ < 0.0075,
      `Upper lip must sit flush on dental arch without duck-bill pout (upperLipZ=${upperLipZ.toFixed(4)}, subnasaleZ=${subnasaleZ.toFixed(4)})`
    );
    assert.ok(
      lowerLipZ - lateralMouthZ < 0.0105,
      `Mouth & cheeks must form a broad human U-arch rather than a V-shaped duck bill (lowerLipZ=${lowerLipZ.toFixed(4)}, lateralMouthZ=${lateralMouthZ.toFixed(4)})`
    );
    assert.ok(
      lowerLipZ > mentolabialZ + 0.003,
      `Full lower lip must project past mentolabial crease (lowerLipZ=${lowerLipZ.toFixed(4)}, mentolabialZ=${mentolabialZ.toFixed(4)})`
    );
    assert.ok(
      chinZ > mentolabialZ - 0.001,
      `Defined masculine chin should step forward from mentolabial hollow (chinZ=${chinZ.toFixed(4)}, mentolabialZ=${mentolabialZ.toFixed(4)})`
    );

    const upperForeheadZ = sampleAvgZ(-0.025, 0.025, 0.045, 0.062);
    const glabellaZ = sampleAvgZ(-0.008, 0.008, 0.014, 0.021);
    assert.ok(
      upperForeheadZ < glabellaZ - 0.003,
      `Forehead must slope naturally backward above the brow ridge instead of bulging forward (upperForeheadZ=${upperForeheadZ.toFixed(4)}, glabellaZ=${glabellaZ.toFixed(4)})`
    );

    // Verify shared cranium upper profile stays finite and slopes backward from lower to upper forehead
    const lowNz = Math.sqrt(1 - 0.2 * 0.2);
    const highNz = Math.sqrt(1 - 0.55 * 0.55);
    const lowFront = evalCraniumUpperProfile(0, 0.2, lowNz, 1.0);
    const highFront = evalCraniumUpperProfile(0, 0.55, highNz, 1.0);
    const lowFrontZ = lowNz * lowFront.rz + lowFront.dz;
    const highFrontZ = highNz * highFront.rz + highFront.dz;
    assert.ok(Number.isFinite(lowFrontZ) && Number.isFinite(highFrontZ));
    assert.ok(
      highFrontZ < lowFrontZ - 0.008,
      `Shared cranium upper profile must slope back smoothly (high=${highFrontZ.toFixed(4)}, low=${lowFrontZ.toFixed(4)})`
    );

    // Verify all 5 morph targets exist, are finite, and have non-zero displacements
    const morphs = head.morphAttributes.position;
    assert.equal(morphs.length, MORPH_TARGET_NAMES.length);
    for (let m = 0; m < morphs.length; m++) {
      const attr = morphs[m];
      assert.equal(attr.count, pos.count);
      let maxDelta = 0;
      for (let i = 0; i < attr.count; i++) {
        const dx = attr.getX(i);
        const dy = attr.getY(i);
        const dz = attr.getZ(i);
        assert.ok(Number.isFinite(dx) && Number.isFinite(dy) && Number.isFinite(dz));
        maxDelta = Math.max(maxDelta, Math.hypot(dx, dy, dz));
      }
      assert.ok(maxDelta > 0.003, `Morph target ${MORPH_TARGET_NAMES[m]} must displace geometry`);
    }

    // Verify skin weights are normalized to 1.0
    for (let i = 0; i < sw.count; i++) {
      const sum = sw.getX(i) + sw.getY(i) + sw.getZ(i) + sw.getW(i);
      assert.ok(Math.abs(sum - 1.0) < 1e-4, `Head skin weight sum must equal 1, got ${sum}`);
    }
  });

  it('sculpts anatomically mirrored 3D ears with recessed concha bowl and rolled outer helix rim', () => {
    const hc = new THREE.Vector3(0, 1.572, 0.01);
    const leftEar = createSculptedEarGeometry(1, hc, 1.0);
    const rightEar = createSculptedEarGeometry(-1, hc, 1.0);

    const lPos = leftEar.attributes.position;
    const rPos = rightEar.attributes.position;
    const lNorm = leftEar.attributes.normal;
    assert.equal(lPos.count, rPos.count, 'Left and right sculpted ears have identical topology');
    assert.ok(lPos.count > 500, 'Sculpted ear has high-resolution multi-contour mesh');

    leftEar.computeBoundingBox();
    rightEar.computeBoundingBox();
    const lBox = leftEar.boundingBox!;
    const rBox = rightEar.boundingBox!;
    const lSize = new THREE.Vector3();
    lBox.getSize(lSize);
    assert.ok(lSize.y > 0.045 && lSize.y < 0.072, `Natural adult ear height (~5.5-6.2cm), got ${lSize.y.toFixed(4)}m`);
    assert.ok(Math.abs(lBox.max.x + rBox.min.x) < 1e-3, 'Left and right ears mirror symmetrically across X=0');

    // Verify finite normals and sculpted lateral depth variance (outer helix extends further than recessed concha)
    let minOutX = Infinity;
    let maxOutX = -Infinity;
    for (let i = 0; i < lPos.count; i++) {
      const x = lPos.getX(i);
      const y = lPos.getY(i);
      const z = lPos.getZ(i);
      assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z));
      assert.ok(
        Number.isFinite(lNorm.getX(i)) &&
          Number.isFinite(lNorm.getY(i)) &&
          Number.isFinite(lNorm.getZ(i))
      );
      if (Math.abs(y - (hc.y - 0.008)) < 0.012 && Math.abs(z - (hc.z - 0.013)) < 0.012) {
        if (x < minOutX) minOutX = x;
        if (x > maxOutX) maxOutX = x;
      }
    }
    assert.ok(
      maxOutX - minOutX > 0.006,
      `Ear must have clear 3D relief between concha and helix rim (deltaX=${(maxOutX - minOutX).toFixed(4)}m)`
    );
  });
});

describe('denim jacket collar structure & natural cloth folds (elbows, waist, knees)', () => {
  it('builds a structured folded trucker collar with outward normals, hair clearance, and valid 4-zone UVs', () => {
    const rig = createHumanoidSkeleton(1.0, 1.0);
    for (const jacketOpen of [true, false]) {
      const jacket = buildMergedJacketGeometry(rig, 1.0, 1.0, jacketOpen);
      assert.ok(jacket.jacketGeo !== null, `jacket geometry built (open=${jacketOpen})`);
      assert.ok(jacket.hardwareParts.length >= 11, 'jacket buttons present');

      const pos = jacket.jacketGeo.attributes.position;
      const norm = jacket.jacketGeo.attributes.normal;
      const uv = jacket.jacketGeo.attributes.uv;
      let collarCount = 0;
      let maxCollarY = -Infinity;
      let minBackCollarZ = Infinity;
      let maxSideCollarX = 0;

      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        const u = uv.getX(i);
        const v = uv.getY(i);
        assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z));
        assert.ok(Number.isFinite(norm.getX(i)) && Number.isFinite(norm.getY(i)) && Number.isFinite(norm.getZ(i)));
        assert.ok(u >= -1e-4 && u <= 1.0001, `jacket UV u out of bounds: ${u}`);
        assert.ok(v >= -1e-4 && v <= 1.0001, `jacket UV v out of bounds: ${v}`);

        // Zone C1 (u >= 0.855, v >= 0.50) is the sculpted folded spread collar
        if (u >= 0.855 && v >= 0.5) {
          collarCount++;
          if (y > maxCollarY) maxCollarY = y;
          if (z < minBackCollarZ && Math.abs(x) < 0.04) minBackCollarZ = z;
          if (Math.abs(x) > maxSideCollarX) maxSideCollarX = Math.abs(x);
        }
      }

      assert.ok(collarCount > 300, 'Sculpted folded collar has dense multi-ring topology');
      assert.ok(maxCollarY >= 1.435 && maxCollarY <= 1.45, `Collar stand rises naturally (${maxCollarY.toFixed(4)}m)`);
      assert.ok(minBackCollarZ >= -0.08, `Back collar stays tucked under long hair (${minBackCollarZ.toFixed(4)}m)`);
      assert.ok(maxSideCollarX >= 0.115, `Folded collar leaf flares cleanly over shoulder yoke (${maxSideCollarX.toFixed(4)}m)`);
    }
  });

  it('produces localized inner-elbow creases, forearm cuff stacking, and jeans behind-knee honeycombs without disturbing cuffs', () => {
    // 1. Sleeve inner-elbow creases (theta = PI -> cosT = -1 is inner cubital fossa)
    const shoulderVal = evaluateSleeveFoldMod(Math.PI, 0, 0, 2, 1, 1.0);
    assert.equal(shoulderVal, 0, 'Upper shoulder ring stays crease-free for clean arm skinning');

    const elbowSamples = [6, 7, 8, 9, 10].map((idx) =>
      evaluateSleeveFoldMod(Math.PI, 1.0, 0, idx, 1, 1.0)
    );
    const elbowSpan = Math.max(...elbowSamples) - Math.min(...elbowSamples);
    assert.ok(elbowSpan > 0.004, `Inner elbow creases exhibit clear 3D fold amplitude (${(elbowSpan * 1000).toFixed(2)}mm)`);

    const cuffSamples = [12, 13].map((idx) =>
      evaluateSleeveFoldMod(Math.PI * 0.5, 0, 0.9, idx, 1, 1.0)
    );
    const cuffSpan = Math.max(...cuffSamples) - Math.min(...cuffSamples);
    assert.ok(cuffSpan > 0.002, `Forearm above wrist cuff has realistic denim stacking fold (${(cuffSpan * 1000).toFixed(2)}mm)`);

    // 2. Jeans behind-knee honeycombs (alpha = 0 -> cosA = +1 is rear popliteal fossa) & watertight cuff cutoff
    const rig = createHumanoidSkeleton(1.0, 1.0);
    const kneeY = rig.boneDefs[BONE_IDX.LeftLeg].pos.y;
    const cuffTopY = getPantsCuffMetrics(rig.boneDefs[BONE_IDX.LeftFoot].pos.y, 1.0, 1.0).cuffTopY;

    const honeycombSamples = [-0.04, -0.02, 0, 0.02, 0.04].map((dy) =>
      evaluatePantsLegFoldMod(0, kneeY + dy, kneeY, cuffTopY, 1, 1.0)
    );
    const honeycombSpan = Math.max(...honeycombSamples) - Math.min(...honeycombSamples);
    assert.ok(
      honeycombSpan > 0.0035,
      `Behind-knee honeycombs form crisp 3D pleats (${(honeycombSpan * 1000).toFixed(2)}mm)`
    );

    // Strictly zero fold modulation at or below cuffTopY + 0.002 to preserve watertight cuff seal
    assert.equal(evaluatePantsLegFoldMod(0, cuffTopY + 0.001, kneeY, cuffTopY, 1, 1.0), 0);
    assert.equal(evaluatePantsLegFoldMod(Math.PI, cuffTopY - 0.01, kneeY, cuffTopY, 1, 1.0), 0);
  });
});

describe('studio lighting presets & anatomical contact-shadow depth', () => {
  it('defines distinct physically calibrated lighting presets for Studio, Daylight, Warm, and Dramatic moods', () => {
    assert.equal(LIGHTING_PRESETS.length, LIGHTING_PRESET_IDS.length);
    const seenBg = new Set<number>();
    const seenKeyColor = new Set<number>();

    for (const id of LIGHTING_PRESET_IDS) {
      const cfg = getLightingPresetConfig(id);
      assert.equal(cfg.id, id);
      assert.ok(cfg.label.length >= 3);
      assert.ok(cfg.exposure >= 0.9 && cfg.exposure <= 1.25, `${id} exposure in ACES range`);
      assert.ok(cfg.envIntensity >= 0.25 && cfg.envIntensity <= 0.9, `${id} envIntensity valid`);
      assert.ok(cfg.key.intensity > cfg.fill.intensity && cfg.fill.intensity > 0, `${id} key > fill > 0`);
      assert.ok(cfg.rim.intensity > 0.3 && cfg.hemi.intensity > 0.3, `${id} rim & hemi active`);
      assert.ok(cfg.contactShadowOpacity >= 0.35 && cfg.contactShadowOpacity <= 0.75);
      seenBg.add(cfg.backgroundHex);
      seenKeyColor.add(cfg.key.colorHex);
    }

    assert.equal(seenBg.size, LIGHTING_PRESET_IDS.length, 'Every lighting preset has a distinct studio backdrop mood');
    assert.equal(seenKeyColor.size, LIGHTING_PRESET_IDS.length, 'Every lighting preset has a distinct key light temperature');

    // Daylight backdrop must be significantly brighter than Studio/Dramatic; Dramatic must have highest key:fill contrast
    const studio = getLightingPresetConfig('studio');
    const daylight = getLightingPresetConfig('daylight');
    const dramatic = getLightingPresetConfig('dramatic');
    const daylightL = new THREE.Color(daylight.backgroundHex).getHSL({ h: 0, s: 0, l: 0 }).l;
    const studioL = new THREE.Color(studio.backgroundHex).getHSL({ h: 0, s: 0, l: 0 }).l;
    assert.ok(
      daylightL > 0.5 && daylightL > studioL * 10,
      `Siang Alami uses a bright airy daylight backdrop (daylightL=${daylightL.toFixed(3)}, studioL=${studioL.toFixed(3)})`
    );
    assert.ok(
      dramatic.key.intensity / dramatic.fill.intensity > studio.key.intensity / studio.fill.intensity * 1.8,
      'Dramatis delivers clearly higher key-to-fill editorial contrast than Studio'
    );
  });

  it('computes soft under-chin, under-hair, and under-collar neck AO and isolates neck UVs from hands/ears', () => {
    const underChin = evaluateNeckContactShadow(0.5, 0.92, true);
    const midThroat = evaluateNeckContactShadow(0.5, 0.56, true);
    const backNape = evaluateNeckContactShadow(0.0, 0.68, true);
    const collarWithJacket = evaluateNeckContactShadow(0.5, 0.38, true);
    const collarNoJacket = evaluateNeckContactShadow(0.5, 0.38, false);

    assert.ok(
      underChin.underChin > midThroat.underChin + 0.2,
      `Under-chin AO (${underChin.underChin.toFixed(3)}) must clearly exceed mid-throat (${midThroat.underChin.toFixed(3)})`
    );
    assert.ok(
      backNape.underHair > midThroat.underHair + 0.2,
      `Back nape under-hair AO (${backNape.underHair.toFixed(3)}) must clearly shade beneath long hair`
    );
    assert.ok(
      collarWithJacket.underCollar > collarNoJacket.underCollar + 0.04,
      'Wearing the structured jacket deepens under-collar contact AO'
    );
    assert.ok(
      underChin.totalOcclusion <= 0.58 && backNape.totalOcclusion <= 0.58,
      'Soft skin AO remains subtle and never crushes into harsh black'
    );

    // Verify 2-zone Body_Skin UV isolation: neck strictly in Zone A (u <= 0.49), ears & hands in Zone B (u >= 0.51)
    const rig = createHumanoidSkeleton(1.0, 1.0);
    const headCenter = new THREE.Vector3(0, 1.572, 0.01);
    const body = buildMergedBodySkinGeometry(rig, headCenter, 1.0, 1.0, 1.0, true);
    assert.ok(body.skinGeo);
    const pos = body.skinGeo.attributes.position;
    const uv = body.skinGeo.attributes.uv;

    let neckVertsInZoneA = 0;
    let handVertsInZoneB = 0;
    let crossBleedVerts = 0;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const u = uv.getX(i);
      if (Math.abs(x) < 0.068 && y >= 1.38 && y <= 1.525) {
        if (u <= 0.49) neckVertsInZoneA++;
        else crossBleedVerts++;
      } else if (Math.abs(x) > 0.14 && y < 1.1) {
        if (u >= 0.51) handVertsInZoneB++;
        else crossBleedVerts++;
      }
    }
    assert.ok(neckVertsInZoneA > 100, `Neck vertices cleanly mapped into Zone A (${neckVertsInZoneA})`);
    assert.ok(handVertsInZoneB > 400, `Wrist & hand vertices cleanly mapped into Zone B (${handVertsInZoneB})`);
    assert.equal(crossBleedVerts, 0, 'Zero UV zone cross-bleed between neck AO and hands/wrists');
  });
});





