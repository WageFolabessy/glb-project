import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as THREE from 'three';
import {
  ANIMATION_CLIP_CATALOG,
  buildGltfAnimationClipsData,
  evaluateAvatarAnimationClip,
} from '../three/animations';
import {
  buildMergedShoesGeometry,
  evaluateChuck70LastShape,
  getShoeUpperRingSpecs,
  sampleShoeUpperFrontSurface,
} from '../three/builders/accessoriesBuilder';
import { buildMergedHairGeometry, createTaperedHairRibbon } from '../three/builders/hairBuilder';
import { buildRiggedGLBArrayBuffer } from '../three/glbExporter';
import { computeFacePhotoRect, PBR_SPECS } from '../three/pbrSpecs';
import {
  ANIMATION_CLIP_IDS,
  BONE_IDX,
  DEFAULT_AVATAR_STATE,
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

  it('builds merged hair geometry with integer shell tiling and finite UVs', () => {
    const geom = buildMergedHairGeometry(new THREE.Vector3(0, 1.572, 0.01), 1.0);
    assert.ok(geom !== null);
    const uv = geom.attributes.uv;
    let maxU = -Infinity;
    let maxV = -Infinity;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      assert.ok(Number.isFinite(u) && Number.isFinite(v));
      if (u > maxU) maxU = u;
      if (v > maxV) maxV = v;
    }
    assert.equal(Math.round(maxU), 3);
    assert.equal(Math.round(maxV), 2);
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


