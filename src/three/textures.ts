import * as THREE from 'three';
import type { AvatarState } from '../types/avatar';
import { drawRoundedRectPath, shadeHexColor } from '../utils/math';
import { computeFacePhotoRect } from './pbrSpecs';

export class AvatarTextureSet {
  readonly skinCanvas: HTMLCanvasElement;
  readonly skinTexture: THREE.CanvasTexture;
  readonly skinBumpCanvas: HTMLCanvasElement;
  readonly skinBumpTexture: THREE.CanvasTexture;
  readonly skinRoughnessCanvas: HTMLCanvasElement;
  readonly skinRoughnessTexture: THREE.CanvasTexture;

  readonly bodySkinCanvas: HTMLCanvasElement;
  readonly bodySkinTexture: THREE.CanvasTexture;
  readonly bodySkinBumpCanvas: HTMLCanvasElement;
  readonly bodySkinBumpTexture: THREE.CanvasTexture;

  readonly fingernailCanvas: HTMLCanvasElement;
  readonly fingernailTexture: THREE.CanvasTexture;

  readonly hairCanvas: HTMLCanvasElement;
  readonly hairTexture: THREE.CanvasTexture;
  readonly hairBumpCanvas: HTMLCanvasElement;
  readonly hairBumpTexture: THREE.CanvasTexture;
  readonly hairRoughnessCanvas: HTMLCanvasElement;
  readonly hairRoughnessTexture: THREE.CanvasTexture;

  readonly shirtCanvas: HTMLCanvasElement;
  readonly shirtTexture: THREE.CanvasTexture;
  readonly cottonBumpCanvas: HTMLCanvasElement;
  readonly cottonBumpTexture: THREE.CanvasTexture;

  readonly jacketCanvas: HTMLCanvasElement;
  readonly jacketTexture: THREE.CanvasTexture;

  readonly pantsCanvas: HTMLCanvasElement;
  readonly pantsTexture: THREE.CanvasTexture;

  readonly pantsCuffCanvas: HTMLCanvasElement;
  readonly pantsCuffTexture: THREE.CanvasTexture;
  readonly pantsCuffBumpCanvas: HTMLCanvasElement;
  readonly pantsCuffBumpTexture: THREE.CanvasTexture;

  readonly leatherPatchCanvas: HTMLCanvasElement;
  readonly leatherPatchTexture: THREE.CanvasTexture;

  readonly denimBumpCanvas: HTMLCanvasElement;
  readonly denimBumpTexture: THREE.CanvasTexture;
  readonly denimRoughnessCanvas: HTMLCanvasElement;
  readonly denimRoughnessTexture: THREE.CanvasTexture;

  readonly leatherBumpCanvas: HTMLCanvasElement;
  readonly leatherBumpTexture: THREE.CanvasTexture;

  readonly metalBumpCanvas: HTMLCanvasElement;
  readonly metalBumpTexture: THREE.CanvasTexture;

  readonly dogTagPhotoCanvas: HTMLCanvasElement;
  readonly dogTagPhotoTexture: THREE.CanvasTexture;

  readonly dogTagTextCanvas: HTMLCanvasElement;
  readonly dogTagTextTexture: THREE.CanvasTexture;

  readonly sockCanvas: HTMLCanvasElement;
  readonly sockTexture: THREE.CanvasTexture;

  readonly shoeSoleCanvas: HTMLCanvasElement;
  readonly shoeSoleTexture: THREE.CanvasTexture;
  readonly shoeSoleBumpCanvas: HTMLCanvasElement;
  readonly shoeSoleBumpTexture: THREE.CanvasTexture;
  readonly shoeSoleRoughnessCanvas: HTMLCanvasElement;
  readonly shoeSoleRoughnessTexture: THREE.CanvasTexture;

  readonly shoeUpperCanvas: HTMLCanvasElement;
  readonly shoeUpperTexture: THREE.CanvasTexture;
  readonly shoeUpperBumpCanvas: HTMLCanvasElement;
  readonly shoeUpperBumpTexture: THREE.CanvasTexture;
  readonly shoeUpperRoughnessCanvas: HTMLCanvasElement;
  readonly shoeUpperRoughnessTexture: THREE.CanvasTexture;

  constructor(maxAnisotropy: number) {
    const aniso = Math.min(Math.max(maxAnisotropy, 1), 8);

    const makeCanvasTex = (
      w: number,
      h: number,
      repeat = false,
      useAniso = true,
      isDataMap = false
    ) => {
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const texture = new THREE.CanvasTexture(canvas);
      texture.colorSpace = isDataMap ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      if (repeat) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
      }
      if (useAniso) {
        texture.anisotropy = aniso;
      }
      return { canvas, texture };
    };

    const skin = makeCanvasTex(1024, 1024);
    this.skinCanvas = skin.canvas;
    this.skinTexture = skin.texture;

    const skinBump = makeCanvasTex(1024, 1024, false, true, true);
    this.skinBumpCanvas = skinBump.canvas;
    this.skinBumpTexture = skinBump.texture;

    const skinRough = makeCanvasTex(1024, 1024, false, true, true);
    this.skinRoughnessCanvas = skinRough.canvas;
    this.skinRoughnessTexture = skinRough.texture;

    const bodySkin = makeCanvasTex(512, 512, true, false);
    this.bodySkinCanvas = bodySkin.canvas;
    this.bodySkinTexture = bodySkin.texture;

    const bodySkinBump = makeCanvasTex(512, 512, true, false, true);
    this.bodySkinBumpCanvas = bodySkinBump.canvas;
    this.bodySkinBumpTexture = bodySkinBump.texture;

    const fingernail = makeCanvasTex(256, 256, false, true);
    this.fingernailCanvas = fingernail.canvas;
    this.fingernailTexture = fingernail.texture;

    const hair = makeCanvasTex(512, 512, true, true);
    this.hairCanvas = hair.canvas;
    this.hairTexture = hair.texture;

    const hairBump = makeCanvasTex(512, 512, true, true, true);
    this.hairBumpCanvas = hairBump.canvas;
    this.hairBumpTexture = hairBump.texture;

    const hairRough = makeCanvasTex(512, 512, true, true, true);
    this.hairRoughnessCanvas = hairRough.canvas;
    this.hairRoughnessTexture = hairRough.texture;

    const shirt = makeCanvasTex(1024, 1024);
    this.shirtCanvas = shirt.canvas;
    this.shirtTexture = shirt.texture;

    const cottonBump = makeCanvasTex(256, 256, true, true, true);
    cottonBump.texture.repeat.set(8, 8);
    this.cottonBumpCanvas = cottonBump.canvas;
    this.cottonBumpTexture = cottonBump.texture;

    const jacket = makeCanvasTex(1024, 1024);
    this.jacketCanvas = jacket.canvas;
    this.jacketTexture = jacket.texture;

    const pants = makeCanvasTex(1024, 1024);
    pants.texture.wrapS = THREE.RepeatWrapping;
    this.pantsCanvas = pants.canvas;
    this.pantsTexture = pants.texture;

    const pantsCuff = makeCanvasTex(1024, 256);
    pantsCuff.texture.wrapS = THREE.RepeatWrapping;
    this.pantsCuffCanvas = pantsCuff.canvas;
    this.pantsCuffTexture = pantsCuff.texture;

    const pantsCuffBump = makeCanvasTex(1024, 256, false, true, true);
    pantsCuffBump.texture.wrapS = THREE.RepeatWrapping;
    this.pantsCuffBumpCanvas = pantsCuffBump.canvas;
    this.pantsCuffBumpTexture = pantsCuffBump.texture;

    const leatherPatch = makeCanvasTex(256, 192);
    this.leatherPatchCanvas = leatherPatch.canvas;
    this.leatherPatchTexture = leatherPatch.texture;

    const denimBump = makeCanvasTex(512, 512, true, true, true);
    denimBump.texture.repeat.set(6, 6);
    this.denimBumpCanvas = denimBump.canvas;
    this.denimBumpTexture = denimBump.texture;

    const denimRough = makeCanvasTex(512, 512, true, true, true);
    denimRough.texture.repeat.set(6, 6);
    this.denimRoughnessCanvas = denimRough.canvas;
    this.denimRoughnessTexture = denimRough.texture;

    const leatherBump = makeCanvasTex(256, 256, true, false, true);
    leatherBump.texture.repeat.set(2, 2);
    this.leatherBumpCanvas = leatherBump.canvas;
    this.leatherBumpTexture = leatherBump.texture;

    const metalBump = makeCanvasTex(256, 256, true, true, true);
    metalBump.texture.repeat.set(2, 2);
    this.metalBumpCanvas = metalBump.canvas;
    this.metalBumpTexture = metalBump.texture;

    const tagPhoto = makeCanvasTex(512, 820);
    this.dogTagPhotoCanvas = tagPhoto.canvas;
    this.dogTagPhotoTexture = tagPhoto.texture;

    const tagText = makeCanvasTex(512, 820);
    this.dogTagTextCanvas = tagText.canvas;
    this.dogTagTextTexture = tagText.texture;

    const sock = makeCanvasTex(256, 256, false, false);
    this.sockCanvas = sock.canvas;
    this.sockTexture = sock.texture;

    const shoeSole = makeCanvasTex(1024, 512);
    this.shoeSoleCanvas = shoeSole.canvas;
    this.shoeSoleTexture = shoeSole.texture;

    const shoeSoleBump = makeCanvasTex(1024, 512, false, true, true);
    this.shoeSoleBumpCanvas = shoeSoleBump.canvas;
    this.shoeSoleBumpTexture = shoeSoleBump.texture;

    const shoeSoleRough = makeCanvasTex(1024, 512, false, true, true);
    this.shoeSoleRoughnessCanvas = shoeSoleRough.canvas;
    this.shoeSoleRoughnessTexture = shoeSoleRough.texture;

    const shoeUpper = makeCanvasTex(1024, 512);
    this.shoeUpperCanvas = shoeUpper.canvas;
    this.shoeUpperTexture = shoeUpper.texture;

    const shoeUpperBump = makeCanvasTex(1024, 512, false, true, true);
    this.shoeUpperBumpCanvas = shoeUpperBump.canvas;
    this.shoeUpperBumpTexture = shoeUpperBump.texture;

    const shoeUpperRough = makeCanvasTex(1024, 512, false, true, true);
    this.shoeUpperRoughnessCanvas = shoeUpperRough.canvas;
    this.shoeUpperRoughnessTexture = shoeUpperRough.texture;
  }

  redrawAll(state: AvatarState): void {
    this.redrawFaceTexture(state);
    this.redrawSkinPbrMaps();
    this.redrawBodySkinTexture(state);
    this.redrawBodySkinBumpMap();
    this.redrawFingernailTexture(state);
    this.redrawHairTexture();
    this.redrawFabricPbrMaps();
    this.redrawShirtTexture(state);
    this.redrawJacketTexture(state);
    this.redrawPantsTexture(state);
    this.redrawLeatherPatchTexture();
    this.redrawDogTagTextures(state);
    this.redrawSockTexture();
    this.redrawShoeTextures(state);
  }

  redrawBodySkinTexture(state: AvatarState): void {
    const ctx = this.bodySkinCanvas.getContext('2d');
    if (!ctx) return;
    const w = this.bodySkinCanvas.width;
    const h = this.bodySkinCanvas.height;

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, shadeHexColor(state.skinColor, -8));
    grad.addColorStop(0.5, state.skinColor);
    grad.addColorStop(1, shadeHexColor(state.skinColor, -5));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 40; i++) {
      const gx = (i * 137) % w;
      const gy = (i * 199) % h;
      const rad = 32 + (i % 45);
      const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, rad);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(185, 110, 75, 0.08)' : 'rgba(255, 224, 195, 0.07)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(gx - rad, gy - rad, rad * 2, rad * 2);
    }
    ctx.fillStyle = 'rgba(80, 42, 24, 0.045)';
    for (let i = 0; i < 2200; i++) {
      ctx.fillRect((i * 73) % w, (i * 151) % h, 2, 2);
    }
    this.bodySkinTexture.needsUpdate = true;
  }

  /**
   * Procedural 256x256 anatomical fingernail plate texture harmonized dynamically with
   * the user's chosen skin tone:
   * - Bottom (v = 0.0..0.12): warm cuticle / eponychium skin blend
   * - Lower-mid (v = 0.10..0.24): subtle translucent pale lunula half-moon
   * - Center (v = 0.18..0.78): warm rosy translucent keratin nail bed with fine ridges
   * - Top (v = 0.78..1.00): soft curved off-white/ivory free edge with natural smile line
   */
  redrawFingernailTexture(state: AvatarState): void {
    const ctx = this.fingernailCanvas.getContext('2d');
    if (!ctx) return;
    const w = this.fingernailCanvas.width;
    const h = this.fingernailCanvas.height;

    const skinCol = new THREE.Color(state.skinColor);
    const bedCol = skinCol.clone().lerp(new THREE.Color('#e3b2a6'), 0.52);
    const bedDeep = skinCol.clone().lerp(new THREE.Color('#c88a7d'), 0.5);
    const cuticleCol = skinCol.clone().lerp(new THREE.Color('#8e5c4c'), 0.32);

    // 1. Base translucent nail-bed gradient (top = free edge v=1, bottom = cuticle v=0)
    const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
    baseGrad.addColorStop(0.0, '#f3ece0');
    baseGrad.addColorStop(0.16, '#ede4d5');
    baseGrad.addColorStop(0.24, `#${bedCol.getHexString()}`);
    baseGrad.addColorStop(0.76, `#${bedDeep.getHexString()}`);
    baseGrad.addColorStop(0.92, `#${bedCol.getHexString()}`);
    baseGrad.addColorStop(1.0, `#${cuticleCol.getHexString()}`);
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Curved natural ivory free-edge ("smile line") across top of nail (v = 0.76..1.0)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, h * 0.27);
    ctx.quadraticCurveTo(w * 0.5, h * 0.165, 0, h * 0.27);
    ctx.closePath();
    const edgeGrad = ctx.createLinearGradient(0, 0, 0, h * 0.27);
    edgeGrad.addColorStop(0.0, '#f5efe4');
    edgeGrad.addColorStop(0.62, '#efe7da');
    edgeGrad.addColorStop(1.0, 'rgba(236, 226, 212, 0.22)');
    ctx.fillStyle = edgeGrad;
    ctx.fill();

    // Soft rosy-tan hyponychium transition shadow right under smile line
    ctx.strokeStyle = 'rgba(138, 78, 66, 0.2)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.275);
    ctx.quadraticCurveTo(w * 0.5, h * 0.175, w, h * 0.275);
    ctx.stroke();
    ctx.restore();

    // 3. Subtle pale crescent lunula at the cuticle base (v = 0.06..0.22)
    ctx.save();
    const lunGrad = ctx.createRadialGradient(w * 0.5, h * 0.93, 6, w * 0.5, h * 0.93, w * 0.34);
    lunGrad.addColorStop(0.0, 'rgba(252, 246, 238, 0.62)');
    lunGrad.addColorStop(0.62, 'rgba(248, 240, 230, 0.36)');
    lunGrad.addColorStop(1.0, 'rgba(248, 240, 230, 0)');
    ctx.fillStyle = lunGrad;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.93, w * 0.34, h * 0.16, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Micro longitudinal keratin sheen striations
    for (let x = 6; x < w - 6; x += 5) {
      ctx.fillStyle = x % 10 === 0 ? 'rgba(255, 252, 248, 0.05)' : 'rgba(92, 54, 44, 0.035)';
      ctx.fillRect(x, h * 0.12, 1.4, h * 0.78);
    }

    // 5. Soft lateral nail-fold & cuticle perimeter depth shading so edges embed organically
    const sideL = ctx.createLinearGradient(0, 0, w * 0.18, 0);
    sideL.addColorStop(0, 'rgba(96, 54, 42, 0.26)');
    sideL.addColorStop(1, 'rgba(96, 54, 42, 0)');
    ctx.fillStyle = sideL;
    ctx.fillRect(0, 0, w * 0.18, h);

    const sideR = ctx.createLinearGradient(w, 0, w * 0.82, 0);
    sideR.addColorStop(0, 'rgba(96, 54, 42, 0.26)');
    sideR.addColorStop(1, 'rgba(96, 54, 42, 0)');
    ctx.fillStyle = sideR;
    ctx.fillRect(w * 0.82, 0, w * 0.18, h);

    const cutGrad = ctx.createLinearGradient(0, h * 0.88, 0, h);
    cutGrad.addColorStop(0, 'rgba(92, 52, 40, 0)');
    cutGrad.addColorStop(1, 'rgba(84, 46, 36, 0.34)');
    ctx.fillStyle = cutGrad;
    ctx.fillRect(0, h * 0.88, w, h * 0.12);

    this.fingernailTexture.needsUpdate = true;
  }

  redrawBodySkinBumpMap(): void {
    const ctx = this.bodySkinBumpCanvas.getContext('2d');
    if (!ctx) return;
    const w = this.bodySkinBumpCanvas.width;
    const h = this.bodySkinBumpCanvas.height;

    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);

    // Subtle periodic skin pores and organic micro-grain
    for (let i = 0; i < 6500; i++) {
      const px = (i * 97 + 19) % w;
      const py = (i * 193 + 41) % h;
      const bright = i % 3 === 0 ? 142 : 112;
      ctx.fillStyle = `rgb(${bright},${bright},${bright})`;
      ctx.fillRect(px, py, 2, 2);
    }
    this.bodySkinBumpTexture.needsUpdate = true;
  }

  redrawSkinPbrMaps(): void {
    const bctx = this.skinBumpCanvas.getContext('2d');
    if (bctx) {
      const w = this.skinBumpCanvas.width;
      const h = this.skinBumpCanvas.height;

      bctx.fillStyle = '#808080';
      bctx.fillRect(0, 0, w, h);

      // Fine dermal micro-pores (slightly more visible across T-zone & cheeks)
      for (let i = 0; i < 16000; i++) {
        const px = (i * 131 + 29) % w;
        const py = (i * 257 + 53) % h;
        const inFace = px > w * 0.28 && px < w * 0.72 && py > h * 0.25 && py < h * 0.78;
        const delta = inFace ? (i % 2 === 0 ? -16 : 12) : i % 2 === 0 ? -9 : 7;
        const v = 128 + delta;
        bctx.fillStyle = `rgb(${v},${v},${v})`;
        bctx.fillRect(px, py, inFace ? 2 : 3, 2);
      }

      // Delicate natural horizontal forehead micro-lines (matching portrait photos)
      bctx.strokeStyle = 'rgba(92, 92, 92, 0.35)';
      bctx.lineWidth = 2.0;
      [0.34, 0.372, 0.402].forEach((yf) => {
        bctx.beginPath();
        bctx.moveTo(w * 0.42, h * yf);
        bctx.quadraticCurveTo(w * 0.5, h * yf - 3, w * 0.58, h * yf);
        bctx.stroke();
      });

      // Raised micro-strokes for eyebrow hairs and recessed eyelid creases (synced with headBuilder.ts)
      const eyeY = h * 0.491;
      const eyeOffset = w * 0.06;
      const browY = h * 0.457;
      [-1, 1].forEach((side) => {
        const ex = w * 0.5 + side * eyeOffset;
        bctx.strokeStyle = 'rgba(176, 176, 176, 0.46)';
        bctx.lineWidth = 1.6;
        const browStart = w * 0.5 + side * 16;
        const browEnd = ex + side * 39;
        for (let b = 0; b < 42; b++) {
          const t = b / 41;
          const bx = browStart + (browEnd - browStart) * t;
          const by = browY + 3.0 - Math.sin(t * Math.PI) * 4.4 - t * 1.2;
          bctx.beginPath();
          bctx.moveTo(bx, by + 4.2);
          bctx.lineTo(bx + side * (2.5 + t * 4.5), by - 4.0);
          bctx.stroke();
        }

        // Upper eyelid crease depth
        bctx.strokeStyle = 'rgba(56, 56, 56, 0.78)';
        bctx.lineWidth = 2.4;
        bctx.beginPath();
        bctx.moveTo(ex - side * 25, eyeY - 2.5);
        bctx.bezierCurveTo(
          ex - side * 13,
          eyeY - 22.5,
          ex + side * 12,
          eyeY - 21.5,
          ex + side * 26,
          eyeY - 3.5
        );
        bctx.stroke();
      });

      // Subtle alar crease & nostril depth
      const noseTipY = h * 0.576;
      [-1, 1].forEach((side) => {
        bctx.strokeStyle = 'rgba(72, 72, 72, 0.65)';
        bctx.lineWidth = 2.6;
        bctx.beginPath();
        bctx.arc(
          w * 0.5 + side * 32,
          noseTipY + 5,
          13.5,
          side === -1 ? Math.PI * 0.58 : -Math.PI * 0.12,
          side === -1 ? Math.PI * 1.12 : Math.PI * 0.42
        );
        bctx.stroke();
      });

      // Vertical micro-creases across full masculine human lips
      const lipY = h * (47 / 72);
      bctx.strokeStyle = 'rgba(84, 84, 84, 0.42)';
      bctx.lineWidth = 1.4;
      for (let i = -21; i <= 21; i++) {
        const lx = w * 0.5 + i * 2.7;
        const span = Math.max(5, 22 - Math.abs(i) * 0.68);
        bctx.beginPath();
        bctx.moveTo(lx, lipY - span * 0.65);
        bctx.quadraticCurveTo(lx + (i > 0 ? 1 : -1), lipY + 4, lx, lipY + span * 1.1);
        bctx.stroke();
      }
      bctx.strokeStyle = 'rgba(42, 42, 42, 0.85)';
      bctx.lineWidth = 3.0;
      bctx.beginPath();
      bctx.moveTo(w * 0.5 - 63, lipY + 1);
      bctx.quadraticCurveTo(w * 0.5, lipY + 3.4, w * 0.5 + 63, lipY + 1);
      bctx.stroke();

      this.skinBumpTexture.needsUpdate = true;
    }

    const rctx = this.skinRoughnessCanvas.getContext('2d');
    if (rctx) {
      const w = this.skinRoughnessCanvas.width;
      const h = this.skinRoughnessCanvas.height;

      // Base matte-satin skin roughness (~0.66 -> rgb 168)
      rctx.fillStyle = 'rgb(168, 168, 168)';
      rctx.fillRect(0, 0, w, h);

      // Slightly higher roughness along outer temples, jaw & scalp hairline (~0.74..0.88)
      const hairlineR = rctx.createLinearGradient(0, h * 0.12, 0, h * 0.31);
      hairlineR.addColorStop(0, 'rgb(228, 228, 228)');
      hairlineR.addColorStop(0.65, 'rgb(206, 206, 206)');
      hairlineR.addColorStop(1, 'rgba(168, 168, 168, 0)');
      rctx.fillStyle = hairlineR;
      rctx.fillRect(0, h * 0.12, w, h * 0.19);

      // Natural realistic T-zone & cheekbone specular sheen (forehead, nose bridge/tip, cheekbones, chin)
      const paintSheenZone = (cx: number, cy: number, rx: number, ry: number, minVal: number) => {
        const g = rctx.createRadialGradient(cx, cy, Math.min(rx, ry) * 0.12, cx, cy, Math.max(rx, ry));
        g.addColorStop(0, `rgb(${minVal}, ${minVal}, ${minVal})`);
        g.addColorStop(0.65, `rgba(${minVal + 24}, ${minVal + 24}, ${minVal + 24}, 0.72)`);
        g.addColorStop(1, 'rgba(168, 168, 168, 0)');
        rctx.fillStyle = g;
        rctx.save();
        rctx.translate(cx, cy);
        rctx.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
        rctx.beginPath();
        rctx.arc(0, 0, Math.max(rx, ry), 0, Math.PI * 2);
        rctx.fill();
        rctx.restore();
      };

      // Forehead center sheen (~0.47 -> 120)
      paintSheenZone(w * 0.5, h * 0.38, 74, 42, 118);
      // Nose bridge & fuller rounded tip sheen (~0.46 -> 118)
      paintSheenZone(w * 0.5, h * 0.565, 28, 44, 118);
      // Upper cheekbone subtle sheen (~0.49 -> 125)
      paintSheenZone(w * 0.5 - 66, h * 0.545, 34, 24, 124);
      paintSheenZone(w * 0.5 + 66, h * 0.545, 34, 24, 124);
      // Chin pad subtle sheen (~0.48 -> 122)
      paintSheenZone(w * 0.5, h * 0.742, 34, 22, 122);

      // Matte eyebrows (~0.88 -> 224) & glossy corneal eyes (~0.12 -> 30)
      const eyeY = h * 0.491;
      const eyeOffset = w * 0.06;
      const browY = h * 0.453;
      [-1, 1].forEach((side) => {
        const ex = w * 0.5 + side * eyeOffset;
        rctx.strokeStyle = 'rgb(226, 226, 226)';
        rctx.lineCap = 'round';
        rctx.lineWidth = 15;
        rctx.beginPath();
        rctx.moveTo(w * 0.5 + side * 16, browY + 3.0);
        rctx.quadraticCurveTo(ex + side * 4, browY - 3.2, ex + side * 39, browY + 1);
        rctx.stroke();

        // Wet glossy cornea & sclera matching relaxed human eye aperture
        rctx.fillStyle = 'rgb(30, 30, 30)';
        rctx.beginPath();
        rctx.moveTo(ex - side * 27, eyeY + 2.2);
        rctx.bezierCurveTo(
          ex - side * 15,
          eyeY - 14.5,
          ex + side * 12,
          eyeY - 14.0,
          ex + side * 27,
          eyeY + 0.4
        );
        rctx.bezierCurveTo(
          ex + side * 14,
          eyeY + 12.2,
          ex - side * 12,
          eyeY + 12.6,
          ex - side * 27,
          eyeY + 2.2
        );
        rctx.closePath();
        rctx.fill();
      });

      // Natural satin-matte masculine lips (~0.52 -> 134, zero plastic lip-gloss shine!)
      const lipY = h * (47 / 72);
      rctx.fillStyle = 'rgb(134, 134, 134)';
      rctx.beginPath();
      rctx.ellipse(w * 0.5, lipY + 5, 64, 27, 0, 0, Math.PI * 2);
      rctx.fill();

      // Glossy enamel teeth (~0.24 -> 62) & moist inner mouth (~0.32 -> 82)
      rctx.fillStyle = 'rgb(82, 82, 82)';
      rctx.fillRect(10, 924, 234, 92);
      rctx.fillStyle = 'rgb(60, 60, 60)';
      rctx.fillRect(260, 924, 112, 92);

      this.skinRoughnessTexture.needsUpdate = true;
    }
  }

  redrawFabricPbrMaps(): void {
    // 1. Seamless 3x1 diagonal denim twill bump + roughness maps
    const dbCtx = this.denimBumpCanvas.getContext('2d');
    const drCtx = this.denimRoughnessCanvas.getContext('2d');
    if (dbCtx && drCtx) {
      const w = this.denimBumpCanvas.width;
      const h = this.denimBumpCanvas.height;

      dbCtx.fillStyle = '#787878';
      dbCtx.fillRect(0, 0, w, h);
      drCtx.fillStyle = 'rgb(218, 218, 218)';
      drCtx.fillRect(0, 0, w, h);

      // Exact periodic diagonal twill (step divides w cleanly so RepeatWrapping tiles seamlessly)
      const step = 4;
      for (let x = -h; x < w + h; x += step) {
        const bright = ((x / step) & 1) === 0;
        dbCtx.strokeStyle = bright ? 'rgba(204, 204, 204, 0.72)' : 'rgba(72, 72, 72, 0.58)';
        dbCtx.lineWidth = 1.65;
        dbCtx.beginPath();
        dbCtx.moveTo(x, 0);
        dbCtx.lineTo(x + h, h);
        dbCtx.stroke();

        drCtx.strokeStyle = bright ? 'rgba(196, 196, 196, 0.5)' : 'rgba(236, 236, 236, 0.5)';
        drCtx.lineWidth = 1.6;
        drCtx.beginPath();
        drCtx.moveTo(x, 0);
        drCtx.lineTo(x + h, h);
        drCtx.stroke();
      }

      // Cross weft & natural ring-spun cotton slub streaks
      for (let y = 0; y < h; y += 4) {
        dbCtx.fillStyle = y % 8 === 0 ? 'rgba(48, 48, 48, 0.24)' : 'rgba(176, 176, 176, 0.14)';
        dbCtx.fillRect(0, y, w, 1);
      }
      for (let s = 0; s < 140; s++) {
        const sx = (s * 83) % w;
        const sy = (s * 139) % h;
        const slen = 16 + (s % 28);
        dbCtx.fillStyle = s % 2 === 0 ? 'rgba(186, 186, 186, 0.25)' : 'rgba(92, 92, 92, 0.22)';
        dbCtx.fillRect(sx, sy, 2, slen);
        if (sy + slen > h) dbCtx.fillRect(sx, 0, 2, sy + slen - h);
      }

      this.denimBumpTexture.needsUpdate = true;
      this.denimRoughnessTexture.needsUpdate = true;
    }

    // 2. Seamless fine cotton jersey knit bump (shirt, laces, socks)
    const cCtx = this.cottonBumpCanvas.getContext('2d');
    if (cCtx) {
      const w = this.cottonBumpCanvas.width;
      const h = this.cottonBumpCanvas.height;
      cCtx.fillStyle = '#808080';
      cCtx.fillRect(0, 0, w, h);

      for (let y = 0; y < h; y += 4) {
        for (let x = 0; x < w; x += 4) {
          const checker = ((x + y) / 4) % 2 === 0;
          cCtx.fillStyle = checker ? 'rgb(154,154,154)' : 'rgb(104,104,104)';
          cCtx.fillRect(x, y, 2, 2);
          cCtx.fillStyle = checker ? 'rgb(112,112,112)' : 'rgb(144,144,144)';
          cCtx.fillRect(x + 2, y + 2, 2, 2);
        }
      }
      this.cottonBumpTexture.needsUpdate = true;
    }

    // 3. Seamless pebbled leather grain bump (waistband patch)
    const lCtx = this.leatherBumpCanvas.getContext('2d');
    if (lCtx) {
      const w = this.leatherBumpCanvas.width;
      const h = this.leatherBumpCanvas.height;
      lCtx.fillStyle = '#747474';
      lCtx.fillRect(0, 0, w, h);
      for (let i = 0; i < 620; i++) {
        const px = (i * 53 + 11) % w;
        const py = (i * 97 + 23) % h;
        const rad = 2.5 + (i % 4) * 0.9;
        const g = lCtx.createRadialGradient(px, py, 0.4, px, py, rad);
        g.addColorStop(0, 'rgba(196, 196, 196, 0.72)');
        g.addColorStop(1, 'rgba(92, 92, 92, 0)');
        lCtx.fillStyle = g;
        lCtx.beginPath();
        lCtx.arc(px, py, rad, 0, Math.PI * 2);
        lCtx.fill();
      }
      this.leatherBumpTexture.needsUpdate = true;
    }

    // 4. Seamless brushed stainless steel micro-bump (dog-tags & hardware)
    const mCtx = this.metalBumpCanvas.getContext('2d');
    if (mCtx) {
      const w = this.metalBumpCanvas.width;
      const h = this.metalBumpCanvas.height;
      mCtx.fillStyle = '#808080';
      mCtx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) {
        const v = 116 + ((y * 37) % 26);
        mCtx.fillStyle = `rgb(${v},${v},${v})`;
        mCtx.fillRect(0, y, w, 1);
      }
      this.metalBumpTexture.needsUpdate = true;
    }
  }

  redrawHairTexture(): void {
    const ctx = this.hairCanvas.getContext('2d');
    const bctx = this.hairBumpCanvas.getContext('2d');
    const rctx = this.hairRoughnessCanvas.getContext('2d');
    if (!ctx) return;
    const w = this.hairCanvas.width;
    const h = this.hairCanvas.height;

    // Deep rich jet-black base (identical at y=0 and y=h for seamless RepeatWrapping)
    const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
    baseGrad.addColorStop(0.0, '#040406');
    baseGrad.addColorStop(0.24, '#09090c');
    baseGrad.addColorStop(0.5, '#0e0d11');
    baseGrad.addColorStop(0.76, '#08080b');
    baseGrad.addColorStop(1.0, '#040406');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    if (bctx) {
      bctx.fillStyle = '#767676';
      bctx.fillRect(0, 0, w, h);
    }
    if (rctx) {
      // Natural dry-wavy 2C-3A jet-black hair roughness (~0.62 -> rgb 158, eliminates silvery plastic glare)
      rctx.fillStyle = 'rgb(158, 158, 158)';
      rctx.fillRect(0, 0, w, h);
    }

    // Helper: draw a seamlessly tiling 2-period sinusoidal curly path from y=0 to y=h
    const strokeCurlyPath = (
      targetCtx: CanvasRenderingContext2D,
      baseX: number,
      swayAmp: number,
      phase: number
    ) => {
      const steps = 16;
      targetCtx.beginPath();
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const y = t * h;
        // 2 full sine periods top-to-bottom => exact wrap at y=0 and y=h
        const x = baseX + Math.sin(t * Math.PI * 4 + phase) * swayAmp;
        if (s === 0) targetCtx.moveTo(x, y);
        else targetCtx.lineTo(x, y);
      }
      targetCtx.stroke();
    };

    // Wavy 2C-3A macro curl shadow/ridge clumps (replaces straight flat comb lines with curly 3D relief)
    const clumpCount = 26;
    for (let c = 0; c < clumpCount; c++) {
      const cx = ((c + 0.5) / clumpCount) * w;
      const sway = 9.5 + (c % 3) * 3.4;
      const phase = (c * 1.15) % (Math.PI * 2);
      const wrapOffsets = cx < 28 ? [0, w] : cx > w - 28 ? [0, -w] : [0];

      for (const ox of wrapOffsets) {
        const x = cx + ox;
        // Dark curl trough
        ctx.strokeStyle = 'rgba(2, 2, 3, 0.62)';
        ctx.lineWidth = (w / clumpCount) * 0.64;
        strokeCurlyPath(ctx, x, sway, phase);

        // Subtle deep espresso-charcoal curl crest highlight
        ctx.strokeStyle = 'rgba(24, 22, 26, 0.24)';
        ctx.lineWidth = (w / clumpCount) * 0.26;
        strokeCurlyPath(ctx, x + 3.2, sway, phase + 0.18);

        if (bctx) {
          bctx.strokeStyle = 'rgba(38, 38, 38, 0.58)';
          bctx.lineWidth = (w / clumpCount) * 0.56;
          strokeCurlyPath(bctx, x - 2.4, sway, phase);

          bctx.strokeStyle = 'rgba(224, 224, 224, 0.48)';
          bctx.lineWidth = (w / clumpCount) * 0.28;
          strokeCurlyPath(bctx, x + 2.8, sway, phase + 0.18);
        }
        if (rctx) {
          rctx.strokeStyle = 'rgba(196, 196, 196, 0.42)';
          rctx.lineWidth = (w / clumpCount) * 0.48;
          strokeCurlyPath(rctx, x - 2.0, sway, phase);
        }
      }
    }

    // Fine multi-scale 2C-3A curly-wavy hair fibers across albedo, bump, and roughness
    const strandCount = 1040;
    for (let i = 0; i < strandCount; i++) {
      const baseX = (i / strandCount) * w;
      const hash = (i * 41 + 17) % 100;
      const lw = 0.55 + (i % 4) * 0.3;
      const sway = (10.5 + (i % 5) * 2.1) * (i % 2 === 0 ? 1 : -1);
      const phase = ((i * 0.31) % 1) * Math.PI * 2;

      if (hash > 91) {
        ctx.strokeStyle = 'rgba(34, 30, 34, 0.3)';
      } else if (hash > 66) {
        ctx.strokeStyle = 'rgba(16, 15, 19, 0.58)';
      } else if (hash > 30) {
        ctx.strokeStyle = 'rgba(7, 7, 10, 0.85)';
      } else {
        ctx.strokeStyle = 'rgba(2, 2, 3, 0.97)';
      }
      ctx.lineWidth = lw;

      const bumpLum = hash > 74 ? 246 : hash > 42 ? 168 : 40;
      const roughLum = hash > 80 ? 128 : hash > 44 ? 162 : 202;

      const offsets = baseX < 26 ? [0, w] : baseX > w - 26 ? [0, -w] : [0];
      for (const ox of offsets) {
        const x = baseX + ox;
        strokeCurlyPath(ctx, x, sway, phase);

        if (bctx) {
          bctx.strokeStyle = `rgba(${bumpLum},${bumpLum},${bumpLum},0.86)`;
          bctx.lineWidth = lw * 1.2;
          strokeCurlyPath(bctx, x, sway, phase);
        }
        if (rctx) {
          rctx.strokeStyle = `rgba(${roughLum},${roughLum},${roughLum},0.84)`;
          rctx.lineWidth = lw * 1.15;
          strokeCurlyPath(rctx, x, sway, phase);
        }
      }
    }

    // Subtle natural jet-black curl luster band (zero opacity at seam edges)
    const sheen = ctx.createLinearGradient(0, h * 0.18, 0, h * 0.62);
    sheen.addColorStop(0, 'rgba(36, 33, 38, 0)');
    sheen.addColorStop(0.5, 'rgba(36, 33, 38, 0.045)');
    sheen.addColorStop(1, 'rgba(36, 33, 38, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, h * 0.18, w, h * 0.44);

    this.hairTexture.needsUpdate = true;
    this.hairBumpTexture.needsUpdate = true;
    this.hairRoughnessTexture.needsUpdate = true;
  }

  redrawFaceTexture(state: AvatarState): void {
    const ctx = this.skinCanvas.getContext('2d');
    if (!ctx) return;
    const w = this.skinCanvas.width;
    const h = this.skinCanvas.height;

    ctx.fillStyle = state.skinColor;
    ctx.fillRect(0, 0, w, h);

    // Rich warm-to-shaded anatomical face complexion gradient
    const warmFace = ctx.createRadialGradient(
      w * 0.5,
      h * 0.5,
      w * 0.02,
      w * 0.5,
      h * 0.52,
      w * 0.28
    );
    warmFace.addColorStop(0, shadeHexColor(state.skinColor, 13));
    warmFace.addColorStop(0.58, state.skinColor);
    warmFace.addColorStop(1, shadeHexColor(state.skinColor, -15));
    ctx.fillStyle = warmFace;
    ctx.fillRect(w * 0.16, h * 0.16, w * 0.68, h * 0.78);

    // Subtle skin undertone mottling & micro-freckles for real photographic skin variation
    for (let i = 0; i < 42; i++) {
      const gx = w * 0.3 + ((i * 89) % (w * 0.4));
      const gy = h * 0.28 + ((i * 113) % (h * 0.48));
      const rad = 18 + (i % 26);
      const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, rad);
      g.addColorStop(0, i % 2 === 0 ? 'rgba(182, 104, 72, 0.055)' : 'rgba(255, 228, 198, 0.05)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(gx - rad, gy - rad, rad * 2, rad * 2);
    }

    ctx.fillStyle = 'rgba(78, 42, 24, 0.042)';
    for (let i = 0; i < 4200; i++) {
      ctx.fillRect((i * 113) % w, (i * 197) % h, 2, 2);
    }

    // Feathered natural swept-back hairline with irregular baby hairs (synced to visible hairline at y~0.352)
    const hairlineGrad = ctx.createLinearGradient(0, h * 0.16, 0, h * 0.372);
    hairlineGrad.addColorStop(0, 'rgba(13, 14, 17, 0.92)');
    hairlineGrad.addColorStop(0.55, 'rgba(16, 16, 19, 0.5)');
    hairlineGrad.addColorStop(0.84, 'rgba(24, 21, 20, 0.16)');
    hairlineGrad.addColorStop(1, 'rgba(24, 21, 20, 0)');
    ctx.fillStyle = hairlineGrad;
    ctx.fillRect(w * 0.18, h * 0.16, w * 0.64, h * 0.212);

    ctx.save();
    for (let bh = 0; bh < 115; bh++) {
      const f = (bh / 114) * 2 - 1;
      const hx = w * (0.5 + f * 0.24);
      const archY = h * (0.348 - Math.cos(f * 2.0) * 0.011 + Math.abs(f) * 0.022);
      const len = 10 + ((bh * 17) % 13);
      const drift = Math.sin(bh * 1.7) * 4.5;
      ctx.strokeStyle = bh % 3 === 0 ? 'rgba(18, 17, 19, 0.34)' : 'rgba(26, 22, 22, 0.18)';
      ctx.lineWidth = 1.1 + (bh % 2) * 0.5;
      ctx.beginPath();
      ctx.moveTo(hx, archY - len * 0.6);
      ctx.quadraticCurveTo(hx + drift * 0.6, archY, hx + drift, archY + len * 0.55);
      ctx.stroke();
    }
    ctx.restore();

    // Soft forehead micro-expression lines & restrained warm forehead highlight
    const foreheadGlow = ctx.createRadialGradient(w * 0.5, h * 0.398, 10, w * 0.5, h * 0.398, 72);
    foreheadGlow.addColorStop(0, 'rgba(255, 232, 206, 0.09)');
    foreheadGlow.addColorStop(1, 'rgba(255, 232, 206, 0)');
    ctx.fillStyle = foreheadGlow;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.398, 74, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(116, 72, 46, 0.09)';
    ctx.lineWidth = 1.3;
    [0.376, 0.404].forEach((yf) => {
      ctx.beginPath();
      ctx.moveTo(w * 0.43, h * yf);
      ctx.quadraticCurveTo(w * 0.5, h * yf - 2.2, w * 0.57, h * yf);
      ctx.stroke();
    });

    // Seamless photographic facial color zones + unclipped feathered side-plane depth
    [-1, 1].forEach((side) => {
      const cheekGrad = ctx.createRadialGradient(
        w * 0.5 + side * 68,
        h * 0.548,
        6,
        w * 0.5 + side * 68,
        h * 0.548,
        46
      );
      cheekGrad.addColorStop(0, 'rgba(176, 86, 62, 0.11)');
      cheekGrad.addColorStop(0.6, 'rgba(176, 92, 66, 0.04)');
      cheekGrad.addColorStop(1, 'rgba(176, 92, 66, 0)');
      ctx.fillStyle = cheekGrad;
      ctx.beginPath();
      ctx.arc(w * 0.5 + side * 68, h * 0.548, 48, 0, Math.PI * 2);
      ctx.fill();

      // True lateral jaw/cheek side-plane shadow (strictly unclipped circle so ZERO hard smudge edge!)
      const sidePlaneGrad = ctx.createRadialGradient(
        w * 0.5 + side * 142,
        h * 0.635,
        8,
        w * 0.5 + side * 142,
        h * 0.635,
        74
      );
      sidePlaneGrad.addColorStop(0, 'rgba(64, 34, 20, 0.09)');
      sidePlaneGrad.addColorStop(0.65, 'rgba(68, 38, 22, 0.035)');
      sidePlaneGrad.addColorStop(1, 'rgba(68, 38, 22, 0)');
      ctx.fillStyle = sidePlaneGrad;
      ctx.beginPath();
      ctx.arc(w * 0.5 + side * 142, h * 0.635, 76, 0, Math.PI * 2);
      ctx.fill();

      // Sub-mandibular underside ambient shadow well below jawline so side profile reads crisply
      const underJawGrad = ctx.createRadialGradient(
        w * 0.5 + side * 112,
        h * 0.805,
        12,
        w * 0.5 + side * 112,
        h * 0.805,
        82
      );
      underJawGrad.addColorStop(0, 'rgba(54, 28, 16, 0.17)');
      underJawGrad.addColorStop(0.6, 'rgba(54, 28, 16, 0.06)');
      underJawGrad.addColorStop(1, 'rgba(54, 28, 16, 0)');
      ctx.fillStyle = underJawGrad;
      ctx.beginPath();
      ctx.arc(w * 0.5 + side * 112, h * 0.805, 84, 0, Math.PI * 2);
      ctx.fill();

      // Soft unclipped temple depth framing the lateral brow & forehead
      const templeGrad = ctx.createRadialGradient(
        w * 0.5 + side * 124,
        h * 0.435,
        8,
        w * 0.5 + side * 124,
        h * 0.435,
        54
      );
      templeGrad.addColorStop(0, 'rgba(68, 38, 22, 0.09)');
      templeGrad.addColorStop(1, 'rgba(68, 38, 22, 0)');
      ctx.fillStyle = templeGrad;
      ctx.beginPath();
      ctx.arc(w * 0.5 + side * 124, h * 0.435, 56, 0, Math.PI * 2);
      ctx.fill();
    });

    // Expressive realistic human eyes, brows, sculpted nose & natural masculine lips (skipped when photo projected)
    if (!state.faceImage) {
      const eyeY = h * 0.491;
      const eyeOffset = w * 0.06;
      const browY = h * 0.453;

      [-1, 1].forEach((side) => {
        const ex = w * 0.5 + side * eyeOffset;

        // Soft natural human orbital socket shading under supraorbital brow ridge & medial nose root
        const socketGrad = ctx.createRadialGradient(ex - side * 8, eyeY - 7, 8, ex - side * 2, eyeY - 2, 48);
        socketGrad.addColorStop(0, 'rgba(68, 36, 20, 0.28)');
        socketGrad.addColorStop(0.58, 'rgba(88, 50, 30, 0.12)');
        socketGrad.addColorStop(1, 'rgba(88, 50, 30, 0)');
        ctx.fillStyle = socketGrad;
        ctx.beginPath();
        ctx.ellipse(ex - side * 2, eyeY - 2, 46, 31, 0, 0, Math.PI * 2);
        ctx.fill();

        // Natural soft feathered Indonesian male eyebrows (organic tapered base + dense multi-angle micro hairs)
        const browStart = w * 0.5 + side * 17;
        const browMid = ex + side * 4;
        const browEnd = ex + side * 40;
        ctx.save();

        // Pass 1: Soft skin-blended outer brow halo so borders never look stenciled
        const browHalo = ctx.createLinearGradient(browStart, browY, browEnd, browY);
        browHalo.addColorStop(0, 'rgba(42, 28, 20, 0.16)');
        browHalo.addColorStop(0.2, 'rgba(34, 24, 18, 0.34)');
        browHalo.addColorStop(0.75, 'rgba(34, 24, 18, 0.28)');
        browHalo.addColorStop(1, 'rgba(42, 28, 20, 0.04)');
        ctx.strokeStyle = browHalo;
        ctx.lineCap = 'round';
        ctx.lineWidth = 14.5;
        ctx.beginPath();
        ctx.moveTo(browStart, browY + 3.2);
        ctx.quadraticCurveTo(browMid, browY - 4.0, browEnd, browY + 1.2);
        ctx.stroke();

        // Pass 2: Natural charcoal-brown organic brow silhouette (fuller inner head, sleek tapered tail)
        const browBodyGrad = ctx.createLinearGradient(browStart, browY, browEnd, browY);
        browBodyGrad.addColorStop(0, 'rgba(32, 24, 20, 0.32)');
        browBodyGrad.addColorStop(0.18, 'rgba(24, 18, 16, 0.72)');
        browBodyGrad.addColorStop(0.68, 'rgba(22, 17, 15, 0.76)');
        browBodyGrad.addColorStop(0.88, 'rgba(28, 22, 19, 0.46)');
        browBodyGrad.addColorStop(1, 'rgba(36, 28, 24, 0.06)');
        ctx.fillStyle = browBodyGrad;
        ctx.beginPath();
        ctx.moveTo(browStart - side * 2, browY + 7.5);
        ctx.quadraticCurveTo(browStart + side * 4, browY - 3.5, browMid + side * 8, browY - 6.8);
        ctx.quadraticCurveTo(browEnd - side * 6, browY - 4.2, browEnd + side * 2, browY + 1.6);
        ctx.quadraticCurveTo(browMid + side * 6, browY + 1.8, browStart + side * 3, browY + 8.8);
        ctx.closePath();
        ctx.fill();

        // Pass 3: Dense fine overlapping natural brow hair strands following anatomical growth angles
        for (let b = 0; b < 110; b++) {
          const t = b / 109;
          const bx = browStart + (browEnd - browStart) * t;
          const archCenterY = browY + 2.8 - Math.sin(t * Math.PI) * 4.8 - t * 1.2;
          const jitterY = (((b * 17) % 11) - 5) * 0.85 * (1 - t * 0.45);
          const halfH = (1 - t * 0.52) * 5.2;
          // Hair angle transitions from upward-outward at inner head -> sleek horizontal-outward at tail
          const dx = side * (1.6 + t * 5.4);
          const dy = -(5.0 - t * 4.4);
          const alpha = (0.24 + ((b * 13) % 5) * 0.055) * Math.sin(Math.min(1, t * 1.1) * Math.PI * 0.92);
          ctx.strokeStyle = b % 4 === 0 ? `rgba(42, 32, 26, ${alpha.toFixed(2)})` : `rgba(14, 11, 10, ${alpha.toFixed(2)})`;
          ctx.lineWidth = 0.85 + (b % 3) * 0.25;
          ctx.beginPath();
          ctx.moveTo(bx - dx * 0.35, archCenterY + jitterY + halfH * 0.45);
          ctx.lineTo(bx + dx * 0.75, archCenterY + jitterY + dy * 0.72);
          ctx.stroke();
        }
        ctx.restore();

        // Relaxed, warm, genuinely human masculine almond eye (sleeker adult male aperture so
        // eyes look deeply set and natural from front, side, and high top-down angles!)
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(ex - side * 27, eyeY + 2.2);
        ctx.bezierCurveTo(
          ex - side * 15,
          eyeY - 14.5,
          ex + side * 12,
          eyeY - 14.0,
          ex + side * 27,
          eyeY + 0.4
        );
        ctx.bezierCurveTo(
          ex + side * 14,
          eyeY + 12.2,
          ex - side * 12,
          eyeY + 12.6,
          ex - side * 27,
          eyeY + 2.2
        );
        ctx.closePath();

        // Realistic warm-shaded human sclera (subtle lateral orbital falloff so side view never pops white)
        const scleraGrad = ctx.createRadialGradient(ex, eyeY + 1, 4, ex, eyeY, 27);
        scleraGrad.addColorStop(0, '#dfd6cc');
        scleraGrad.addColorStop(0.55, '#cfc1b6');
        scleraGrad.addColorStop(0.82, '#b49889');
        scleraGrad.addColorStop(1, '#8c6b5e');
        ctx.fillStyle = scleraGrad;
        ctx.fill();
        ctx.clip();

        // Realistic medial tear-duct caruncle
        ctx.fillStyle = 'rgba(168, 100, 88, 0.72)';
        ctx.beginPath();
        ctx.ellipse(ex - side * 23.5, eyeY + 2.0, 5.0, 3.8, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(246, 214, 204, 0.28)';
        ctx.beginPath();
        ctx.ellipse(ex - side * 22.8, eyeY + 1.3, 1.6, 1.3, 0, 0, Math.PI * 2);
        ctx.fill();

        // Natural dark-espresso Indonesian iris (top ~30% naturally tucked under upper lid!)
        const irisY = eyeY - 2.2;
        ctx.fillStyle = '#0c0604';
        ctx.beginPath();
        ctx.ellipse(ex, irisY, 11.2, 14.8, 0, 0, Math.PI * 2);
        ctx.fill();

        const irisGrad = ctx.createRadialGradient(ex, irisY + 4.0, 2.2, ex, irisY, 14.0);
        irisGrad.addColorStop(0, '#160b07');
        irisGrad.addColorStop(0.48, '#381e12');
        irisGrad.addColorStop(0.76, '#24120a');
        irisGrad.addColorStop(1, '#0b0503');
        ctx.fillStyle = irisGrad;
        ctx.beginPath();
        ctx.ellipse(ex, irisY + 0.5, 9.8, 13.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Subtle warm chestnut radial iris fibers
        ctx.save();
        ctx.strokeStyle = 'rgba(98, 56, 32, 0.26)';
        ctx.lineWidth = 0.85;
        for (let r = 0; r < 18; r++) {
          const ang = (r / 18) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(ex + Math.cos(ang) * 4.4, irisY + Math.sin(ang) * 6.0);
          ctx.lineTo(ex + Math.cos(ang) * 9.4, irisY + Math.sin(ang) * 12.6);
          ctx.stroke();
        }
        ctx.restore();

        // Deep black pupil
        ctx.fillStyle = '#040303';
        ctx.beginPath();
        ctx.ellipse(ex, irisY, 4.7, 6.4, 0, 0, Math.PI * 2);
        ctx.fill();

        // Rich natural shadow cast by overhanging upper eyelid & lashes across top 36% of eyeball
        const lidShadow = ctx.createLinearGradient(0, eyeY - 14, 0, eyeY + 1.5);
        lidShadow.addColorStop(0, 'rgba(10, 5, 4, 0.8)');
        lidShadow.addColorStop(0.58, 'rgba(18, 10, 8, 0.36)');
        lidShadow.addColorStop(1, 'rgba(18, 10, 8, 0)');
        ctx.fillStyle = lidShadow;
        ctx.fillRect(ex - 30, eyeY - 16, 60, 19);

        const lowerAo = ctx.createLinearGradient(0, eyeY + 6.5, 0, eyeY + 14);
        lowerAo.addColorStop(0, 'rgba(64, 34, 24, 0)');
        lowerAo.addColorStop(1, 'rgba(64, 34, 24, 0.36)');
        ctx.fillStyle = lowerAo;
        ctx.fillRect(ex - 30, eyeY + 6, 60, 9);

        // Crisp natural wet corneal studio catchlights
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.beginPath();
        ctx.ellipse(ex - 3.2, irisY - 2.2, 2.0, 2.7, -0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 244, 232, 0.44)';
        ctx.beginPath();
        ctx.ellipse(ex + 3.4, irisY + 3.8, 1.05, 1.35, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Soft feathered upper lash-line shadow + crisp dark masculine upper lash root
        ctx.strokeStyle = 'rgba(28, 16, 12, 0.42)';
        ctx.lineWidth = 5.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(ex - side * 26.5, eyeY + 1.8);
        ctx.bezierCurveTo(
          ex - side * 14,
          eyeY - 15.5,
          ex + side * 12,
          eyeY - 15.0,
          ex + side * 27,
          eyeY
        );
        ctx.stroke();

        ctx.strokeStyle = '#140e0c';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(ex - side * 27, eyeY + 2.2);
        ctx.bezierCurveTo(
          ex - side * 15,
          eyeY - 14.5,
          ex + side * 12,
          eyeY - 14.0,
          ex + side * 27,
          eyeY + 0.4
        );
        ctx.stroke();

        // Natural double-eyelid crease (kelopak mata) sitting softly above upper lash line
        ctx.strokeStyle = 'rgba(54, 28, 16, 0.56)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(ex - side * 24, eyeY - 2.2);
        ctx.bezierCurveTo(
          ex - side * 13,
          eyeY - 22.5,
          ex + side * 12,
          eyeY - 21.5,
          ex + side * 26,
          eyeY - 3.5
        );
        ctx.stroke();

        // Subtle warm lower-eyelid waterline + gentle lower-lid roll
        ctx.strokeStyle = 'rgba(156, 108, 96, 0.4)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(ex - side * 23, eyeY + 3.4);
        ctx.bezierCurveTo(
          ex - side * 12,
          eyeY + 12.8,
          ex + side * 13,
          eyeY + 12.4,
          ex + side * 25,
          eyeY + 1.2
        );
        ctx.stroke();

        ctx.strokeStyle = 'rgba(78, 44, 28, 0.24)';
        ctx.lineWidth = 1.7;
        ctx.beginPath();
        ctx.moveTo(ex - side * 20, eyeY + 10.2);
        ctx.quadraticCurveTo(ex, eyeY + 16.5, ex + side * 21, eyeY + 9.2);
        ctx.stroke();
      });

      // Sculpted human nose shading: soft bridge planes, warm rounded tip, natural underside
      const noseTipY = h * 0.576;
      const noseBridgeShadow = ctx.createLinearGradient(w * 0.464, 0, w * 0.536, 0);
      noseBridgeShadow.addColorStop(0, 'rgba(74, 42, 24, 0.16)');
      noseBridgeShadow.addColorStop(0.24, 'rgba(88, 52, 32, 0.08)');
      noseBridgeShadow.addColorStop(0.5, 'rgba(255, 238, 218, 0.13)');
      noseBridgeShadow.addColorStop(0.76, 'rgba(88, 52, 32, 0.08)');
      noseBridgeShadow.addColorStop(1, 'rgba(74, 42, 24, 0.16)');
      ctx.fillStyle = noseBridgeShadow;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, noseTipY - 28, 21, 48, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle warm rose-tan bloodflow + soft highlight on the rounded Indonesian nasal tip
      const noseTipGlow = ctx.createRadialGradient(w * 0.5, noseTipY - 2, 2, w * 0.5, noseTipY - 1, 20);
      noseTipGlow.addColorStop(0, 'rgba(255, 232, 212, 0.14)');
      noseTipGlow.addColorStop(0.65, 'rgba(182, 98, 72, 0.06)');
      noseTipGlow.addColorStop(1, 'rgba(182, 98, 72, 0)');
      ctx.fillStyle = noseTipGlow;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, noseTipY - 2, 18, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      // Soft underside columella & subnasale shadow
      const underNoseShadow = ctx.createRadialGradient(
        w * 0.5,
        noseTipY + 15,
        4,
        w * 0.5,
        noseTipY + 15,
        32
      );
      underNoseShadow.addColorStop(0, 'rgba(60, 32, 18, 0.24)');
      underNoseShadow.addColorStop(0.65, 'rgba(72, 38, 22, 0.11)');
      underNoseShadow.addColorStop(1, 'rgba(72, 38, 22, 0)');
      ctx.fillStyle = underNoseShadow;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, noseTipY + 15, 31, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      [-1, 1].forEach((side) => {
        // Soft natural alar wing outer crease
        ctx.strokeStyle = 'rgba(76, 40, 24, 0.22)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(
          w * 0.5 + side * 30,
          noseTipY + 5,
          12.5,
          side === -1 ? Math.PI * 0.58 : -Math.PI * 0.12,
          side === -1 ? Math.PI * 1.12 : Math.PI * 0.42
        );
        ctx.stroke();

        // Softly feathered realistic nostrils tucked cleanly on the underside of the nose
        const nosX = w * 0.5 + side * 18.5;
        const nosY = noseTipY + 15.5;
        const nosGrad = ctx.createRadialGradient(nosX, nosY, 1.2, nosX, nosY, 8.8);
        nosGrad.addColorStop(0, 'rgba(34, 16, 11, 0.48)');
        nosGrad.addColorStop(0.58, 'rgba(46, 22, 15, 0.3)');
        nosGrad.addColorStop(1, 'rgba(46, 22, 15, 0)');
        ctx.fillStyle = nosGrad;
        ctx.beginPath();
        ctx.ellipse(nosX, nosY, 8.6, 4.2, side * 0.2, 0, Math.PI * 2);
        ctx.fill();
      });

      // Philtrum dimple + subtle vertical philtrum ridges + faint natural mustache shadow
      ctx.fillStyle = 'rgba(84, 48, 30, 0.12)';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.616, 6.2, 13, 0, 0, Math.PI * 2);
      ctx.fill();

      const lipY = h * (47 / 72);
      ctx.strokeStyle = 'rgba(255, 236, 218, 0.13)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(w * 0.5 - 18, lipY - 21);
      ctx.quadraticCurveTo(w * 0.5, lipY - 14, w * 0.5 + 18, lipY - 21);
      ctx.stroke();

      ctx.save();
      for (let s = 0; s < 60; s++) {
        const f = (s / 59) * 2 - 1;
        if (Math.abs(f) < 0.1) continue;
        const sx = w * 0.5 + f * 58;
        const sy = lipY - 24 + Math.abs(f) * 11 + ((s * 7) % 5);
        ctx.fillStyle = 'rgba(42, 28, 22, 0.11)';
        ctx.fillRect(sx, sy, 1.3, 2.8);
      }
      ctx.restore();

      // Mentolabial shadow & subtle sparse chin stubble matching the 3 portraits
      const mentoGrad = ctx.createRadialGradient(w * 0.5, h * 0.716, 2, w * 0.5, h * 0.716, 48);
      mentoGrad.addColorStop(0, 'rgba(68, 36, 20, 0.22)');
      mentoGrad.addColorStop(1, 'rgba(68, 36, 20, 0)');
      ctx.fillStyle = mentoGrad;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.716, 48, 15, 0, 0, Math.PI * 2);
      ctx.fill();

      // Broad natural masculine chin highlight below mentolabial crease
      const chinGlow = ctx.createRadialGradient(w * 0.5, h * 0.754, 6, w * 0.5, h * 0.754, 46);
      chinGlow.addColorStop(0, 'rgba(255, 232, 210, 0.1)');
      chinGlow.addColorStop(1, 'rgba(255, 232, 210, 0)');
      ctx.fillStyle = chinGlow;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.754, 44, 24, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      for (let c = 0; c < 48; c++) {
        const f = (c / 47) * 2 - 1;
        const cx = w * 0.5 + f * 34;
        const cy = h * 0.768 + ((c * 13) % 14) - Math.abs(f) * 5;
        ctx.fillStyle = 'rgba(34, 24, 20, 0.12)';
        ctx.fillRect(cx, cy, 1.3, 2.8);
      }
      ctx.restore();

      // Natural masculine Indonesian lips: wider proportion (±63px), warm muted terracotta-tan pigment
      // blended softly with skin (NO glossy bright pink lipstick!)
      ctx.save();
      const lipHalo = ctx.createRadialGradient(w * 0.5, lipY + 4, 20, w * 0.5, lipY + 4, 74);
      lipHalo.addColorStop(0, 'rgba(148, 94, 78, 0.26)');
      lipHalo.addColorStop(0.7, 'rgba(148, 94, 78, 0.1)');
      lipHalo.addColorStop(1, 'rgba(148, 94, 78, 0)');
      ctx.fillStyle = lipHalo;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, lipY + 4, 70, 32, 0, 0, Math.PI * 2);
      ctx.fill();

      // Natural shaded upper lip with crisp cupid's bow
      const upperLipGrad = ctx.createLinearGradient(0, lipY - 22, 0, lipY + 3);
      upperLipGrad.addColorStop(0, 'rgba(154, 102, 86, 0.78)');
      upperLipGrad.addColorStop(0.45, 'rgba(138, 88, 74, 0.86)');
      upperLipGrad.addColorStop(0.86, 'rgba(116, 68, 58, 0.9)');
      upperLipGrad.addColorStop(1, 'rgba(88, 48, 42, 0.92)');
      ctx.fillStyle = upperLipGrad;
      ctx.beginPath();
      ctx.moveTo(w * 0.5 - 63, lipY + 1);
      ctx.bezierCurveTo(
        w * 0.5 - 42,
        lipY - 11,
        w * 0.5 - 26,
        lipY - 23,
        w * 0.5 - 14,
        lipY - 20
      );
      ctx.quadraticCurveTo(w * 0.5, lipY - 14, w * 0.5 + 14, lipY - 20);
      ctx.bezierCurveTo(
        w * 0.5 + 26,
        lipY - 23,
        w * 0.5 + 42,
        lipY - 11,
        w * 0.5 + 63,
        lipY + 1
      );
      ctx.quadraticCurveTo(w * 0.5, lipY + 4.8, w * 0.5 - 63, lipY + 1);
      ctx.closePath();
      ctx.fill();

      // Natural warm muted lower lip pillow
      const lowerLipGrad = ctx.createLinearGradient(0, lipY, 0, lipY + 30);
      lowerLipGrad.addColorStop(0, 'rgba(136, 86, 74, 0.86)');
      lowerLipGrad.addColorStop(0.38, 'rgba(176, 118, 102, 0.82)');
      lowerLipGrad.addColorStop(0.76, 'rgba(162, 106, 90, 0.74)');
      lowerLipGrad.addColorStop(1, 'rgba(146, 96, 80, 0.25)');
      ctx.fillStyle = lowerLipGrad;
      ctx.beginPath();
      ctx.moveTo(w * 0.5 - 61, lipY + 1);
      ctx.bezierCurveTo(
        w * 0.5 - 36,
        lipY + 34,
        w * 0.5 + 36,
        lipY + 34,
        w * 0.5 + 61,
        lipY + 1
      );
      ctx.quadraticCurveTo(w * 0.5, lipY + 4, w * 0.5 - 61, lipY + 1);
      ctx.closePath();
      ctx.fill();

      // Subtle natural vertical lip grain & gentle satin lower-lip highlight
      ctx.strokeStyle = 'rgba(104, 58, 48, 0.16)';
      ctx.lineWidth = 1.0;
      for (let lg = -16; lg <= 16; lg++) {
        const lx = w * 0.5 + lg * 3.1;
        const hSpan = Math.max(4, 17 - Math.abs(lg) * 0.72);
        ctx.beginPath();
        ctx.moveTo(lx, lipY + 2);
        ctx.quadraticCurveTo(lx + (lg > 0 ? 1 : -1), lipY + hSpan * 0.6, lx, lipY + hSpan);
        ctx.stroke();
      }

      const lipSheen = ctx.createRadialGradient(w * 0.5, lipY + 15, 4, w * 0.5, lipY + 15, 34);
      lipSheen.addColorStop(0, 'rgba(255, 226, 212, 0.16)');
      lipSheen.addColorStop(0.65, 'rgba(255, 220, 206, 0.05)');
      lipSheen.addColorStop(1, 'rgba(255, 220, 206, 0)');
      ctx.fillStyle = lipSheen;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, lipY + 15, 32, 10, 0, 0, Math.PI * 2);
      ctx.fill();

      // Crisp natural lip parting seam & softly shadowed oral commissures
      ctx.strokeStyle = 'rgba(46, 22, 18, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(w * 0.5 - 63, lipY + 1);
      ctx.bezierCurveTo(
        w * 0.5 - 26,
        lipY + 4.0,
        w * 0.5 + 26,
        lipY + 4.0,
        w * 0.5 + 63,
        lipY + 1
      );
      ctx.stroke();

      [-1, 1].forEach((side) => {
        ctx.fillStyle = 'rgba(56, 28, 22, 0.3)';
        ctx.beginPath();
        ctx.ellipse(w * 0.5 + side * 63, lipY + 1.5, 6.5, 4.4, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    } // end procedural facial features

    // Optional Real Portrait Photo Projection cropped strictly to inner facial features with feathered skin blend
    if (state.faceImage) {
      const img = state.faceImage;
      const rect = computeFacePhotoRect(
        w,
        h,
        img.naturalWidth || img.width,
        img.naturalHeight || img.height,
        state.photoScale,
        state.photoOffsetY
      );

      const tempC = document.createElement('canvas');
      tempC.width = w;
      tempC.height = h;
      const tctx = tempC.getContext('2d');

      const maskC = document.createElement('canvas');
      maskC.width = w;
      maskC.height = h;
      const mctx = maskC.getContext('2d');

      if (tctx && mctx) {
        // Draw projected portrait photo
        tctx.drawImage(img, rect.drawX, rect.drawY, rect.drawW, rect.drawH);

        // Subtle warm skin-tone harmonization so photo cheeks/forehead blend seamlessly into 3D skin
        tctx.save();
        tctx.globalCompositeOperation = 'source-atop';
        tctx.globalAlpha = 0.14;
        tctx.fillStyle = state.skinColor;
        tctx.fillRect(0, 0, w, h);
        tctx.restore();

        // Build anatomical V-tapered dual-lobe feathered alpha mask (wide across eyes/cheeks, tapered at lower jaw)
        const paintMaskLobe = (cx: number, cy: number, rx: number, ry: number) => {
          mctx.save();
          mctx.translate(cx, cy);
          mctx.scale(rx, ry);
          const g = mctx.createRadialGradient(0, 0, 0.42, 0, 0, 1.0);
          g.addColorStop(0, 'rgba(255,255,255,1)');
          g.addColorStop(0.62, 'rgba(255,255,255,0.92)');
          g.addColorStop(0.84, 'rgba(255,255,255,0.34)');
          g.addColorStop(1, 'rgba(255,255,255,0)');
          mctx.fillStyle = g;
          mctx.beginPath();
          mctx.arc(0, 0, 1.0, 0, Math.PI * 2);
          mctx.fill();
          mctx.restore();
        };

        // Upper facial shield: forehead, brows, eyes & cheekbones (stays cleanly inside temples)
        paintMaskLobe(w * 0.5, h * 0.502, w * 0.114, h * 0.092);
        // Lower tapered shield: nose, philtrum, full lips & chin center (stays strictly inside tapered jawline)
        paintMaskLobe(w * 0.5, h * 0.628, w * 0.068, h * 0.112);

        tctx.globalCompositeOperation = 'destination-in';
        tctx.drawImage(maskC, 0, 0);

        ctx.save();
        ctx.globalAlpha = state.photoOpacity;
        ctx.drawImage(tempC, 0, 0);
        ctx.restore();
      }
    }

    const cavMucoGrad = ctx.createLinearGradient(10, 924, 244, 924);
    cavMucoGrad.addColorStop(0.0, '#0e0304');
    cavMucoGrad.addColorStop(0.42, '#1f080a');
    cavMucoGrad.addColorStop(0.55, '#6a2f32');
    cavMucoGrad.addColorStop(1.0, '#964f51');
    ctx.fillStyle = cavMucoGrad;
    ctx.fillRect(10, 924, 234, 92);

    ctx.fillStyle = 'rgba(72, 24, 28, 0.25)';
    ctx.fillRect(184, 930, 6, 80);

    ctx.fillStyle = '#7e3c3c';
    ctx.fillRect(260, 924, 112, 16);
    const teethGrad = ctx.createLinearGradient(260, 938, 260, 1016);
    teethGrad.addColorStop(0, '#c8bca6');
    teethGrad.addColorStop(0.28, '#e6dfd1');
    teethGrad.addColorStop(1, '#dcd4c3');
    ctx.fillStyle = teethGrad;
    ctx.fillRect(260, 938, 112, 78);
    ctx.strokeStyle = 'rgba(110, 88, 72, 0.42)';
    ctx.lineWidth = 1.6;
    for (let t = 1; t < 8; t++) {
      const tx = 260 + (t / 8) * 112;
      ctx.beginPath();
      ctx.moveTo(tx, 938);
      ctx.lineTo(tx, 1016);
      ctx.stroke();
    }

    this.skinTexture.needsUpdate = true;
  }

  redrawShirtTexture(state: AvatarState): void {
    const ctx = this.shirtCanvas.getContext('2d');
    if (!ctx) return;
    const w = this.shirtCanvas.width;
    const h = this.shirtCanvas.height;

    if (state.shirtStyle === 'black_beatles') {
      ctx.fillStyle = '#16171c';
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = 'rgba(255,255,255,0.011)';
      for (let y = 0; y < h; y += 5) ctx.fillRect(0, y, w, 1);
      ctx.fillStyle = 'rgba(255,255,255,0.008)';
      for (let x = 0; x < w; x += 5) ctx.fillRect(x, 0, 1, h);

      ctx.save();
      ctx.fillStyle = '#eaecf0';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font = '700 22px Georgia, "Times New Roman", serif';
      ctx.fillText('THE', w * 0.502, h * 0.345);

      ctx.font = '800 50px Georgia, "Times New Roman", serif';
      ctx.fillText('B', w * 0.436, h * 0.405);
      ctx.font = '700 40px Georgia, "Times New Roman", serif';
      ctx.fillText('EA', w * 0.471, h * 0.408);
      ctx.font = '800 54px Georgia, "Times New Roman", serif';
      ctx.fillText('T', w * 0.507, h * 0.418);
      ctx.font = '700 40px Georgia, "Times New Roman", serif';
      ctx.fillText('LES', w * 0.55, h * 0.408);

      ctx.fillStyle = 'rgba(21, 22, 26, 0.22)';
      for (let i = 0; i < 160; i++) {
        ctx.fillRect(w * 0.37 + ((i * 53) % 270), h * 0.25 + ((i * 41) % 165), 3, 2);
      }
      ctx.restore();
    } else if (state.shirtStyle === 'white_graphic') {
      ctx.fillStyle = '#eceef1';
      ctx.fillRect(0, 0, w, h);

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#1d7a42';
      ctx.font = '900 72px Georgia, serif';
      ctx.fillText('B', w * 0.435, h * 0.34);
      ctx.fillText('A', w * 0.562, h * 0.42);

      ctx.save();
      ctx.translate(w * 0.556, h * 0.32);
      ctx.rotate(0.12);
      ctx.fillStyle = '#d9383a';
      ctx.fillRect(-42, -20, 84, 40);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 13px Inter, sans-serif';
      ctx.fillText('GEDUNG', 0, -6);
      ctx.fillText('SATE', 0, 9);
      ctx.restore();

      ctx.save();
      ctx.translate(w * 0.442, h * 0.43);
      ctx.rotate(-0.08);
      ctx.fillStyle = '#2b4fa0';
      ctx.fillRect(-44, -20, 88, 40);
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 12px Inter, sans-serif';
      ctx.fillText('GUA', 0, -6);
      ctx.fillText('BELANDA', 0, 9);
      ctx.restore();
      ctx.restore();
    } else if (state.shirtStyle === 'grey_vneck') {
      ctx.fillStyle = '#cfd3d8';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(71, 85, 105, 0.12)';
      for (let i = 0; i < 1400; i++) ctx.fillRect((i * 83) % w, (i * 127) % h, 2, 2);
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#2b323d';
      ctx.font = '900 42px Impact, "Arial Black", sans-serif';
      ctx.fillText('PERSISTENT', w * 0.5, h * 0.37);
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(w * 0.405, h * 0.415, w * 0.19, 16);
      ctx.restore();
    } else {
      ctx.fillStyle = '#1e222a';
      ctx.fillRect(0, 0, w, h);
    }

    const isLightShirt = state.shirtStyle === 'white_graphic' || state.shirtStyle === 'grey_vneck';
    const hemGrad = ctx.createLinearGradient(0, h * 0.86, 0, h);
    hemGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    hemGrad.addColorStop(1, isLightShirt ? 'rgba(15, 23, 42, 0.12)' : 'rgba(0, 0, 0, 0.28)');
    ctx.fillStyle = hemGrad;
    ctx.fillRect(0, h * 0.86, w, h * 0.14);

    ctx.save();
    ctx.strokeStyle = isLightShirt ? 'rgba(71, 85, 105, 0.34)' : 'rgba(203, 213, 225, 0.17)';
    ctx.setLineDash([7, 5]);
    ctx.lineWidth = 1.6;
    [h * 0.892, h * 0.903].forEach((hy) => {
      ctx.beginPath();
      ctx.moveTo(0, hy);
      ctx.lineTo(w, hy);
      ctx.stroke();
    });
    ctx.restore();

    this.shirtTexture.needsUpdate = true;
  }

  redrawJacketTexture(state: AvatarState): void {
    const ctx = this.jacketCanvas.getContext('2d');
    if (!ctx) return;
    const w = this.jacketCanvas.width;
    const h = this.jacketCanvas.height;

    const isIndigo = state.jacketStyle === 'indigo_trucker';
    ctx.fillStyle = isIndigo ? '#4c6d8e' : '#3a3c3e';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = isIndigo ? 'rgba(210, 228, 245, 0.11)' : 'rgba(220, 224, 228, 0.08)';
    ctx.lineWidth = 1.4;
    for (let i = -h; i < w + h; i += 6) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i - h * 0.65, h);
      ctx.stroke();
    }

    const fadeColor = isIndigo ? 'rgba(170, 200, 228, 0.08)' : 'rgba(165, 168, 170, 0.07)';
    for (let k = 0; k < 6; k++) {
      const gx = w * (0.2 + ((k * 0.27) % 0.65));
      const gy = h * (0.18 + ((k * 0.31) % 0.65));
      const grad = ctx.createRadialGradient(gx, gy, 30, gx, gy, 240);
      grad.addColorStop(0, fadeColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.strokeStyle = isIndigo ? 'rgba(206, 162, 92, 0.74)' : 'rgba(24, 26, 28, 0.75)';
    ctx.setLineDash([7, 4]);
    ctx.lineWidth = 2.5;
    [0.2, 0.35, 0.65, 0.8].forEach((xf) => {
      ctx.beginPath();
      ctx.moveTo(w * xf, 0);
      ctx.lineTo(w * xf, h);
      ctx.stroke();
    });
    [0.22, 0.88].forEach((yf) => {
      ctx.beginPath();
      ctx.moveTo(0, h * yf);
      ctx.lineTo(w, h * yf);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    this.jacketTexture.needsUpdate = true;
  }

  redrawPantsTexture(state: AvatarState): void {
    const ctx = this.pantsCanvas.getContext('2d');
    if (!ctx) return;
    const w = this.pantsCanvas.width;
    const h = this.pantsCanvas.height;

    let baseHex = '#181a1f';
    let twillColor = 'rgba(218, 224, 234, 0.042)';
    let slubLight = 'rgba(205, 212, 224, 0.032)';
    let weftColor = 'rgba(14, 16, 20, 0.075)';
    let stitchColor = 'rgba(128, 128, 134, 0.62)';
    let pocketStitch = 'rgba(156, 148, 136, 0.84)';
    let whiskerColor = 'rgba(142, 148, 158, 0.11)';

    if (state.pantsStyle === 'slate_blue') {
      baseHex = '#325978';
      twillColor = 'rgba(206, 228, 246, 0.062)';
      slubLight = 'rgba(182, 214, 238, 0.045)';
      weftColor = 'rgba(18, 36, 54, 0.068)';
      stitchColor = 'rgba(222, 178, 102, 0.78)';
      pocketStitch = 'rgba(224, 176, 96, 0.90)';
      whiskerColor = 'rgba(186, 216, 240, 0.12)';
    } else if (state.pantsStyle === 'ice_blue') {
      baseHex = '#a2b5c5';
      twillColor = 'rgba(255, 255, 255, 0.095)';
      slubLight = 'rgba(246, 252, 255, 0.06)';
      weftColor = 'rgba(72, 90, 108, 0.052)';
      stitchColor = 'rgba(98, 112, 128, 0.66)';
      pocketStitch = 'rgba(136, 114, 88, 0.84)';
      whiskerColor = 'rgba(245, 250, 255, 0.16)';
    }

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    // 3x1 Right-Hand Diagonal Denim Twill
    const twillStep = w / 256;
    ctx.strokeStyle = twillColor;
    ctx.lineWidth = 1.05;
    for (let x = -w; x < w * 2; x += twillStep) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + w, h);
      ctx.stroke();
    }

    // Horizontal weft grain
    ctx.fillStyle = weftColor;
    for (let y = 0; y < h; y += 5) {
      ctx.fillRect(0, y, w, 1);
    }

    // Authentic ring-spun vertical warp slub streaks (tate-ochi)
    ctx.fillStyle = slubLight;
    for (let s = 0; s < 320; s++) {
      const sx = (s * 97 + 13) % w;
      const sy = (s * 173 + 29) % h;
      const slen = 28 + (s % 64);
      ctx.fillRect(sx, sy, 1.4, slen);
    }

    const trouserTopY = Math.round(h * 0.2);
    const wbBotY = Math.round(h * 0.228);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, trouserTopY, w, h - trouserTopY);
    ctx.clip();

    // Natural front thigh vertical fades & subtle knee highlight
    const fadeCenterAlpha =
      state.pantsStyle === 'ice_blue' ? 0.17 : state.pantsStyle === 'slate_blue' ? 0.12 : 0.13;
    const fadeRGB =
      state.pantsStyle === 'ice_blue'
        ? '242, 248, 255'
        : state.pantsStyle === 'slate_blue'
          ? '172, 206, 232'
          : '148, 152, 162';
    [0.375, 0.625].forEach((ux) => {
      ctx.save();
      ctx.translate(w * ux, h * 0.52);
      ctx.scale(0.52, 1.42);
      const fade = ctx.createRadialGradient(0, 0, 14, 0, 0, 190);
      fade.addColorStop(0, `rgba(${fadeRGB}, ${fadeCenterAlpha})`);
      fade.addColorStop(0.55, `rgba(${fadeRGB}, ${(fadeCenterAlpha * 0.42).toFixed(3)})`);
      fade.addColorStop(1, `rgba(${fadeRGB}, 0)`);
      ctx.fillStyle = fade;
      ctx.fillRect(-210, -240, 420, 480);
      ctx.restore();
    });

    // Subtle organic front hip whiskering (hige) radiating softly from front fly
    ctx.save();
    ctx.globalAlpha = 0.58;
    ctx.strokeStyle = whiskerColor;
    ctx.lineCap = 'round';
    [-1, 1].forEach((side) => {
      for (let k = 0; k < 4; k++) {
        ctx.lineWidth = 4.6 - k * 0.65;
        const y0 = h * (0.314 + k * 0.022);
        const x0 = w * (0.5 + side * 0.036);
        const x1 = w * (0.5 + side * (0.14 + k * 0.012));
        const y1 = y0 - h * (0.01 - k * 0.003);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.quadraticCurveTo((x0 + x1) * 0.5, y0 + 4, x1, y1);
        ctx.stroke();
      }
    });
    // Ultra-subtle blended rear knee honeycombs (hachinosu) — soft natural tonal wear, never harsh bars
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 4.5;
    [0.09, 0.91].forEach((ux) => {
      for (let k = -1; k <= 1; k++) {
        const yMid = h * (0.642 + k * 0.018);
        ctx.beginPath();
        ctx.moveTo(w * (ux - 0.036), yMid - 3);
        ctx.quadraticCurveTo(w * ux, yMid + 4, w * (ux + 0.036), yMid - 3);
        ctx.stroke();
      }
    });
    ctx.restore();

    // Crisp lateral outseam train-track roping shadow & felled double stitching (u = 0.25, 0.75)
    [0.25, 0.75].forEach((ux) => {
      const sx = w * ux;
      // Subtle pressed-open selvedge train-track fade ridges along outer leg seam
      ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
      ctx.fillRect(sx - 1.2, wbBotY, 2.4, h - wbBotY);
      ctx.fillStyle = whiskerColor;
      ctx.fillRect(sx - 5.5, wbBotY, 2.4, h - wbBotY);
      ctx.fillRect(sx + 3.1, wbBotY, 2.4, h - wbBotY);

      ctx.strokeStyle = stitchColor;
      ctx.setLineDash([7, 5]);
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(sx - 4, wbBotY);
      ctx.lineTo(sx - 4, h);
      ctx.moveTo(sx + 4, wbBotY);
      ctx.lineTo(sx + 4, h);
      ctx.stroke();
    });
    ctx.setLineDash([]);

    // Waistband bottom seam depth shadow
    const wbShadow = ctx.createLinearGradient(0, wbBotY - 1, 0, wbBotY + 10);
    wbShadow.addColorStop(0, 'rgba(0, 0, 0, 0.30)');
    wbShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = wbShadow;
    ctx.fillRect(0, wbBotY - 1, w, 11);

    // Waistband top & bottom chain stitching
    ctx.strokeStyle = pocketStitch;
    ctx.setLineDash([8, 5]);
    ctx.lineWidth = 2.0;
    [trouserTopY + 5, wbBotY - 3].forEach((sy) => {
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(w, sy);
      ctx.stroke();
    });

    // Subtle dark bar-tacks where the 5 3D belt loops anchor onto the waistband
    ctx.setLineDash([]);
    ctx.fillStyle = pocketStitch;
    [0.0, 0.24, 0.43, 0.57, 0.76, 1.0].forEach((uLoop) => {
      const lx = w * uLoop;
      ctx.fillRect(lx - 7, trouserTopY + 3, 14, 2.4);
      ctx.fillRect(lx - 7, wbBotY - 2, 14, 2.4);
    });

    // Center-front fly placket crease + authentic J-stitch + bar-tack
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, wbBotY);
    ctx.lineTo(w * 0.5, h * 0.316);
    ctx.stroke();

    ctx.strokeStyle = pocketStitch;
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(w * 0.522, wbBotY + 2);
    ctx.lineTo(w * 0.522, h * 0.296);
    ctx.quadraticCurveTo(w * 0.522, h * 0.314, w * 0.5, h * 0.316);
    ctx.stroke();
    // Fly bottom reinforcement bar-tack
    ctx.setLineDash([]);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(w * 0.494, h * 0.314);
    ctx.lineTo(w * 0.508, h * 0.314);
    ctx.stroke();

    // Front scoop pockets (curved shadow lip + double contrast stitch)
    [-1, 1].forEach((side) => {
      const startU = side < 0 ? 0.258 : 0.742;
      const endU = side < 0 ? 0.398 : 0.602;
      const ctrlU = side < 0 ? 0.355 : 0.645;
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(w * startU, h * 0.278);
      ctx.quadraticCurveTo(w * ctrlU, h * 0.274, w * endU, wbBotY + 2);
      ctx.stroke();

      ctx.strokeStyle = pocketStitch;
      ctx.setLineDash([6, 4]);
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(w * startU, h * 0.283);
      ctx.quadraticCurveTo(w * ctrlU, h * 0.279, w * (endU - side * 0.006), wbBotY + 4);
      ctx.stroke();
    });

    // Right hip watch/coin pocket with crisp top seam shadow & double stitch
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.fillRect(w * 0.304, wbBotY + 9, w * 0.052, 3);
    ctx.strokeStyle = pocketStitch;
    ctx.setLineDash([5, 3]);
    ctx.lineWidth = 1.7;
    ctx.strokeRect(w * 0.304, wbBotY + 10, w * 0.052, h * 0.026);

    // Rear V-yoke double chain-stitch seam
    ctx.strokeStyle = pocketStitch;
    ctx.setLineDash([8, 5]);
    ctx.lineWidth = 1.8;
    [0, 5].forEach((dy) => {
      ctx.beginPath();
      ctx.moveTo(0, h * 0.236 + dy);
      ctx.lineTo(w * 0.25, h * 0.224 + dy);
      ctx.moveTo(w * 0.75, h * 0.224 + dy);
      ctx.lineTo(w, h * 0.236 + dy);
      ctx.stroke();
    });

    // Center-back seat riser flat-felled seam (subtle, tight, tailored)
    ctx.save();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.fillRect(0, wbBotY, 1.2, h * 0.085);
    ctx.fillRect(w - 1.2, wbBotY, 1.2, h * 0.085);
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = pocketStitch;
    ctx.setLineDash([4, 3]);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(2.4, wbBotY);
    ctx.lineTo(2.4, h * 0.312);
    ctx.stroke();
    ctx.restore();
    ctx.setLineDash([]);

    // Natural cuff-tuck ambient occlusion gradient at bottom of leg & interior lining (y: 0.94..1.0)
    const hemAo = ctx.createLinearGradient(0, h * 0.945, 0, h * 0.992);
    hemAo.addColorStop(0, 'rgba(0, 0, 0, 0)');
    hemAo.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
    hemAo.addColorStop(1, 'rgba(0, 0, 0, 0.62)');
    ctx.fillStyle = hemAo;
    ctx.fillRect(0, h * 0.945, w, h * 0.055);
    ctx.restore();

    // Top Atlas Tile (y: 0..trouserTopY): 3D Curved Back Pocket double-stitch & classic arcuate
    const pTop = 10;
    const pBot = 166;
    const pLeft = 32;
    const pRight = w - 32;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, trouserTopY - 8);
    ctx.clip();

    const pFade = ctx.createRadialGradient(
      w * 0.5,
      (pTop + pBot) * 0.54,
      24,
      w * 0.5,
      (pTop + pBot) * 0.54,
      w * 0.44
    );
    pFade.addColorStop(0, 'rgba(255, 255, 255, 0.032)');
    pFade.addColorStop(
      1,
      state.pantsStyle === 'ice_blue' ? 'rgba(0, 0, 0, 0.025)' : 'rgba(0, 0, 0, 0.045)'
    );
    ctx.fillStyle = pFade;
    ctx.fillRect(0, 0, w, trouserTopY - 8);

    const mouthShadow = ctx.createLinearGradient(0, pTop - 2, 0, pTop + 16);
    mouthShadow.addColorStop(0, 'rgba(0, 0, 0, 0.36)');
    mouthShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = mouthShadow;
    ctx.fillRect(pLeft, pTop - 2, pRight - pLeft, 18);

    ctx.strokeStyle = pocketStitch;
    ctx.setLineDash([12, 7]);
    ctx.lineWidth = 3.2;
    [0, 11].forEach((ins) => {
      ctx.beginPath();
      ctx.moveTo(pLeft + ins, pTop + 10 + ins * 0.65);
      ctx.lineTo(pRight - ins, pTop + 10 + ins * 0.65);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(pLeft + 10 + ins, pTop + 6);
      ctx.lineTo(pLeft + 10 + ins, pBot - 10 - ins * 0.6);
      ctx.lineTo(pRight - 10 - ins, pBot - 10 - ins * 0.6);
      ctx.lineTo(pRight - 10 - ins, pTop + 6);
      ctx.stroke();
    });

    ctx.setLineDash([]);
    ctx.lineWidth = 5.0;
    ctx.beginPath();
    ctx.moveTo(pLeft + 8, pTop + 13);
    ctx.lineTo(pLeft + 30, pTop + 13);
    ctx.moveTo(pRight - 30, pTop + 13);
    ctx.lineTo(pRight - 8, pTop + 13);
    ctx.stroke();

    ctx.lineWidth = 3.4;
    ctx.setLineDash([10, 6]);
    [0, 10].forEach((dy) => {
      ctx.beginPath();
      ctx.moveTo(pLeft + 26, pTop + 62 + dy);
      ctx.quadraticCurveTo(w * 0.3, pTop + 46 + dy, w * 0.5, pTop + 88 + dy);
      ctx.quadraticCurveTo(w * 0.7, pTop + 46 + dy, pRight - 26, pTop + 62 + dy);
      ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.restore();

    this.pantsTexture.needsUpdate = true;
    this.redrawPantsCuffTexture(state);
  }

  /**
   * Dedicated 1024x256 Japanese Red-Line Selvedge Cuff PBR Texture + Bump Map:
   * - Horizontal-weft-dominant reverse denim face (distinct from outer warp twill)
   * - u = 0.50 (cx = 512): crisp pressed-open ecru/off-white woven selvedge outseam tape
   *   with recessed central seam fold, lock-stitch ticks, and crimson ticker backing aligned 1:1
   *   with the 3D sculpted twin red-line selvedge ribbons
   * - Top outer hem band (cy = 76..104): diagonal chain-stitch roping + hem stitch
   * - u = 0.0 / 1.0: flat-felled inner medial inseam double-stitching
   */
  redrawPantsCuffTexture(state: AvatarState): void {
    const ctx = this.pantsCuffCanvas.getContext('2d');
    const bctx = this.pantsCuffBumpCanvas.getContext('2d');
    if (!ctx) return;

    const w = this.pantsCuffCanvas.width;
    const h = this.pantsCuffCanvas.height;

    let weftBase = '#343841';
    let weftThread = 'rgba(176, 182, 192, 0.14)';
    let warpDot = 'rgba(16, 18, 24, 0.22)';
    let hemStitch = 'rgba(182, 170, 148, 0.86)';
    let selTape = '#efe9dc';
    let selTapeEdge = '#dcd4c4';

    if (state.pantsStyle === 'slate_blue') {
      weftBase = '#7a95ab';
      weftThread = 'rgba(232, 238, 244, 0.18)';
      warpDot = 'rgba(34, 62, 86, 0.24)';
      hemStitch = 'rgba(226, 174, 88, 0.92)';
      selTape = '#f3ede0';
      selTapeEdge = '#dfd7c5';
    } else if (state.pantsStyle === 'ice_blue') {
      weftBase = '#cfdbe4';
      weftThread = 'rgba(255, 255, 255, 0.22)';
      warpDot = 'rgba(98, 120, 142, 0.16)';
      hemStitch = 'rgba(146, 124, 96, 0.86)';
      selTape = '#f7f3ea';
      selTapeEdge = '#e2dbd0';
    }

    // 1. Reverse-side fine weft-dominant 14oz selvedge denim base (tight woven cotton, never coarse stripes)
    ctx.fillStyle = weftBase;
    ctx.fillRect(0, 0, w, h);

    if (bctx) {
      bctx.fillStyle = '#808080';
      bctx.fillRect(0, 0, w, h);
    }

    // Fine tight horizontal raw-cotton weft grain (1px threads every 2px)
    for (let y = 0; y < h; y += 2) {
      const bright = y % 4 === 0;
      ctx.fillStyle = bright ? weftThread : 'rgba(0, 0, 0, 0.045)';
      ctx.fillRect(0, y, w, 1);
      if (bctx) {
        bctx.fillStyle = bright ? 'rgba(148, 148, 148, 0.42)' : 'rgba(110, 110, 110, 0.36)';
        bctx.fillRect(0, y, w, 1);
      }
    }

    // Fine 3x1 reverse diagonal warp twill (gives authentic woven denim texture up close)
    ctx.strokeStyle = warpDot;
    ctx.lineWidth = 0.85;
    for (let x = -h; x < w + h; x += 3.5) {
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + h, 0);
      ctx.stroke();
      if (bctx) {
        bctx.strokeStyle = 'rgba(114, 114, 114, 0.26)';
        bctx.lineWidth = 0.85;
        bctx.beginPath();
        bctx.moveTo(x, h);
        bctx.lineTo(x + h, 0);
        bctx.stroke();
      }
    }

    // Subtle organic horizontal weft slub flecks
    for (let i = 0; i < 240; i++) {
      const sx = (i * 107 + 19) % w;
      const sy = (i * 53 + 7) % h;
      const slen = 12 + (i % 26);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 252, 245, 0.06)' : 'rgba(0, 0, 0, 0.05)';
      ctx.fillRect(sx, sy, slen, 1.1);
    }

    // 2. Authentic diagonal chain-stitch roping & top hem stitching (around ring 6: cy ~ 84..98)
    for (let x = 0; x < w; x += 28) {
      const ropeGrad = ctx.createLinearGradient(x, 68, x + 16, 106);
      ropeGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      ropeGrad.addColorStop(0.45, 'rgba(0, 0, 0, 0.09)');
      ropeGrad.addColorStop(0.75, 'rgba(255, 255, 255, 0.045)');
      ropeGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = ropeGrad;
      ctx.beginPath();
      ctx.moveTo(x, 68);
      ctx.lineTo(x + 12, 68);
      ctx.lineTo(x + 24, 104);
      ctx.lineTo(x + 12, 104);
      ctx.closePath();
      ctx.fill();
      if (bctx) {
        bctx.fillStyle = 'rgba(154, 154, 154, 0.22)';
        bctx.fillRect(x + 4, 74, 8, 24);
      }
    }

    // Crisp chain-stitch hem line along cy = 94 (visible right below the upper cuff rim)
    ctx.save();
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 95);
    ctx.lineTo(w, 95);
    ctx.stroke();

    ctx.strokeStyle = hemStitch;
    ctx.setLineDash([7, 4]);
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 94);
    ctx.lineTo(w, 94);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    if (bctx) {
      bctx.save();
      bctx.strokeStyle = 'rgba(232, 232, 232, 0.85)';
      bctx.setLineDash([7, 4]);
      bctx.lineWidth = 2.8;
      bctx.beginPath();
      bctx.moveTo(0, 94);
      bctx.lineTo(w, 94);
      bctx.stroke();
      bctx.setLineDash([]);
      bctx.restore();
    }

    // 3. Medial Inseam Flat-Felled Double Stitch (u = 0.0 / 1.0 -> cx = 0 / w)
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.fillRect(0, 44, 5, 178);
    ctx.fillRect(w - 5, 44, 5, 178);
    ctx.strokeStyle = hemStitch;
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(8, 44);
    ctx.lineTo(8, 222);
    ctx.moveTo(w - 8, 44);
    ctx.lineTo(w - 8, 222);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // 4. Lateral Outseam Pressed-Open Japanese White Selvedge Tape + Twin Red-Line Backing
    // Centered exactly at u = 0.50 (cx = 512), spanning vertical cuff wall + bottom/top folds (cy: 42..224)
    const cx = Math.round(w * 0.5);
    const tapeHalfW = 14;
    const tapeY0 = 42;
    const tapeY1 = 224;

    // Soft cast shadow flanking the pressed-open thick selvedge allowance
    const leftSh = ctx.createLinearGradient(cx - tapeHalfW - 6, 0, cx - tapeHalfW, 0);
    leftSh.addColorStop(0, 'rgba(0, 0, 0, 0)');
    leftSh.addColorStop(1, 'rgba(0, 0, 0, 0.36)');
    ctx.fillStyle = leftSh;
    ctx.fillRect(cx - tapeHalfW - 6, tapeY0, 6, tapeY1 - tapeY0);

    const rightSh = ctx.createLinearGradient(cx + tapeHalfW, 0, cx + tapeHalfW + 6, 0);
    rightSh.addColorStop(0, 'rgba(0, 0, 0, 0.36)');
    rightSh.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rightSh;
    ctx.fillRect(cx + tapeHalfW, tapeY0, 6, tapeY1 - tapeY0);

    // Crisp ecru/off-white woven shuttle-loom selvedge tape
    ctx.fillStyle = selTape;
    ctx.fillRect(cx - tapeHalfW, tapeY0, tapeHalfW * 2, tapeY1 - tapeY0);

    // Subtle woven horizontal selvedge tape texture + slightly darker selvedge hem edge
    ctx.fillStyle = selTapeEdge;
    ctx.fillRect(cx - tapeHalfW, tapeY0, 2, tapeY1 - tapeY0);
    ctx.fillRect(cx + tapeHalfW - 2, tapeY0, 2, tapeY1 - tapeY0);
    ctx.fillStyle = 'rgba(130, 120, 104, 0.16)';
    for (let y = tapeY0; y < tapeY1; y += 3) {
      ctx.fillRect(cx - tapeHalfW + 1, y, tapeHalfW * 2 - 2, 1);
    }

    // Crimson red-line ticker thread backing at cx ± 9.1px (exact match to 3D twin red ribbons!)
    ctx.fillStyle = '#c41e24';
    ctx.fillRect(cx - 10.4, tapeY0 + 4, 2.6, tapeY1 - tapeY0 - 8);
    ctx.fillRect(cx + 7.8, tapeY0 + 4, 2.6, tapeY1 - tapeY0 - 8);

    // Recessed central pressed-open outseam fold groove + fine lock-stitch thread ticks
    ctx.fillStyle = 'rgba(20, 22, 26, 0.62)';
    ctx.fillRect(cx - 1.3, tapeY0, 2.6, tapeY1 - tapeY0);
    ctx.fillStyle = 'rgba(218, 210, 194, 0.55)';
    for (let y = tapeY0 + 3; y < tapeY1 - 3; y += 6) {
      ctx.fillRect(cx - 0.6, y, 1.2, 2.4);
    }

    if (bctx) {
      // Raised selvedge tape allowance with deep recessed central seam crease
      bctx.fillStyle = '#a8a8a8';
      bctx.fillRect(cx - tapeHalfW, tapeY0, tapeHalfW * 2, tapeY1 - tapeY0);
      bctx.fillStyle = '#3c3c3c';
      bctx.fillRect(cx - 1.5, tapeY0, 3, tapeY1 - tapeY0);
      bctx.fillStyle = '#d4d4d4';
      bctx.fillRect(cx - 10.4, tapeY0 + 4, 2.6, tapeY1 - tapeY0 - 8);
      bctx.fillRect(cx + 7.8, tapeY0 + 4, 2.6, tapeY1 - tapeY0 - 8);
    }

    // 5. Realistic Fold Crease & Tuck-In Ambient Occlusion
    // Top inner tuck shadow (cy: 0..66 — tucked inside the outer pant leg!)
    const topTuckAo = ctx.createLinearGradient(0, 0, 0, 68);
    topTuckAo.addColorStop(0, 'rgba(0, 0, 0, 0.72)');
    topTuckAo.addColorStop(0.62, 'rgba(0, 0, 0, 0.34)');
    topTuckAo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = topTuckAo;
    ctx.fillRect(0, 0, w, 68);

    // Bottom turn-up crease shadow + inner bottom liner darkening (cy: 186..256)
    const botFoldAo = ctx.createLinearGradient(0, 184, 0, h);
    botFoldAo.addColorStop(0, 'rgba(0, 0, 0, 0)');
    botFoldAo.addColorStop(0.42, 'rgba(0, 0, 0, 0.24)');
    botFoldAo.addColorStop(1, 'rgba(0, 0, 0, 0.68)');
    ctx.fillStyle = botFoldAo;
    ctx.fillRect(0, 184, w, h - 184);

    this.pantsCuffTexture.needsUpdate = true;
    this.pantsCuffBumpTexture.needsUpdate = true;
  }

  /**
   * Vintage vegetable-tanned cognac/saddle leather jacron waistband patch (256x192)
   * with perimeter saddle-stitching and debossed selvedge denim stamp.
   */
  redrawLeatherPatchTexture(): void {
    const ctx = this.leatherPatchCanvas.getContext('2d');
    if (!ctx) return;
    const w = this.leatherPatchCanvas.width;
    const h = this.leatherPatchCanvas.height;

    const baseGrad = ctx.createLinearGradient(0, 0, w, h);
    baseGrad.addColorStop(0, '#855334');
    baseGrad.addColorStop(0.5, '#76462a');
    baseGrad.addColorStop(1, '#5e351e');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle natural leather patina & mottled grain
    for (let i = 0; i < 420; i++) {
      const px = (i * 67 + 11) % w;
      const py = (i * 43 + 7) % h;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(42, 20, 10, 0.08)' : 'rgba(210, 154, 108, 0.07)';
      ctx.fillRect(px, py, 3, 2);
    }

    // Burnished darker leather edges
    const edgeVig = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.2, w * 0.5, h * 0.5, w * 0.62);
    edgeVig.addColorStop(0, 'rgba(0, 0, 0, 0)');
    edgeVig.addColorStop(1, 'rgba(28, 12, 4, 0.42)');
    ctx.fillStyle = edgeVig;
    ctx.fillRect(0, 0, w, h);

    // Perimeter contrast saddle-stitching
    ctx.strokeStyle = 'rgba(222, 182, 124, 0.85)';
    ctx.setLineDash([7, 5]);
    ctx.lineWidth = 2.6;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.setLineDash([]);

    // Debossed inner border frame & vintage stamp typography
    ctx.strokeStyle = 'rgba(38, 18, 8, 0.72)';
    ctx.lineWidth = 3.0;
    drawRoundedRectPath(ctx, 24, 24, w - 48, h - 48, 8);
    ctx.stroke();

    ctx.fillStyle = 'rgba(36, 16, 7, 0.82)';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 22px Georgia, serif';
    ctx.fillText('SELVEDGE', w * 0.5, h * 0.36);

    ctx.fillRect(w * 0.24, h * 0.49, w * 0.52, 2.2);

    ctx.font = '700 15px "Arial Narrow", Arial, sans-serif';
    ctx.fillText('LOT 501 · 14OZ RAW', w * 0.5, h * 0.62);
    ctx.font = '600 11px Georgia, serif';
    ctx.fillText('SHUTTLE LOOM DENIM', w * 0.5, h * 0.75);

    this.leatherPatchTexture.needsUpdate = true;
  }

  redrawShoeTextures(state: AvatarState): void {
    const isBlack = state.shoeStyle === 'black_chuck';

    // 1. Chuck 70 1024x512 Sole Atlas:
    //    - Lower half (y: 260..512): dark gum outsole rim + glossy varnished egret foxing + crisp black pinstripes
    //    - Upper-left (x: 0..490, y: 0..250): smooth glossy rubber toe cap
    //    - Upper-mid (x: 500..870, y: 0..250): embossed diamond-knurled rubber toe bumper
    //    - Upper-right (x: 880..1024, y: 0..250): vintage black Chuck 70 ALL ★ STAR heel license plate
    const sctx = this.shoeSoleCanvas.getContext('2d');
    const sbctx = this.shoeSoleBumpCanvas.getContext('2d');
    const srctx = this.shoeSoleRoughnessCanvas.getContext('2d');
    if (sctx) {
      const sw = this.shoeSoleCanvas.width;
      const sh = this.shoeSoleCanvas.height;
      const egretBase = isBlack ? '#f0eee5' : '#f3ece0';
      const egretLight = isBlack ? '#f6f4ec' : '#f8f3e8';
      const egretShade = isBlack ? '#ddd9ce' : '#dfd7c6';

      sctx.fillStyle = egretBase;
      sctx.fillRect(0, 0, sw, sh);

      if (sbctx) {
        sbctx.fillStyle = '#808080';
        sbctx.fillRect(0, 0, sw, sh);
      }
      if (srctx) {
        // Varnished glossy egret Chuck 70 rubber (~0.23 -> rgb 58)
        srctx.fillStyle = 'rgb(58, 58, 58)';
        srctx.fillRect(0, 0, sw, sh);
      }

      // --- A. Upper-left: Smooth glossy rubber toe cap (x: 0..495, y: 0..252) ---
      const toeGrad = sctx.createLinearGradient(0, 20, 0, 238);
      toeGrad.addColorStop(0.0, egretShade); // subtle rear vamp tuck crease
      toeGrad.addColorStop(0.12, egretLight); // clean molded rear lip highlight
      toeGrad.addColorStop(0.75, egretBase);
      toeGrad.addColorStop(1.0, egretShade); // front rim seam
      sctx.fillStyle = toeGrad;
      sctx.fillRect(0, 0, 496, 252);
      if (sbctx) {
        // Subtle raised molded lip ridge along rear smile edge of toe cap
        sbctx.fillStyle = '#9a9a9a';
        sbctx.fillRect(0, 26, 496, 10);
      }
      if (srctx) {
        srctx.fillStyle = 'rgb(52, 52, 52)';
        srctx.fillRect(0, 0, 496, 252);
      }

      // --- B. Upper-mid: Diamond-knurled rubber toe bumper (x: 500..872, y: 0..252) ---
      const bx0 = 500;
      const bx1 = 872;
      const by0 = 16;
      const by1 = 238;
      sctx.fillStyle = egretBase;
      sctx.fillRect(bx0, 0, bx1 - bx0, 252);
      if (srctx) {
        // Slightly more satin/textured matte rubber on knurled bumper (~0.46 -> rgb 118)
        srctx.fillStyle = 'rgb(118, 118, 118)';
        srctx.fillRect(bx0, by0 + 18, bx1 - bx0, by1 - by0 - 36);
      }
      sctx.save();
      sctx.beginPath();
      sctx.rect(bx0 + 6, by0 + 18, bx1 - bx0 - 12, by1 - by0 - 36);
      sctx.clip();
      sctx.strokeStyle = 'rgba(110, 102, 88, 0.28)';
      sctx.lineWidth = 1.6;
      if (sbctx) {
        sbctx.save();
        sbctx.beginPath();
        sbctx.rect(bx0 + 6, by0 + 18, bx1 - bx0 - 12, by1 - by0 - 36);
        sbctx.clip();
        sbctx.fillStyle = '#686868';
        sbctx.fillRect(bx0 + 6, by0 + 18, bx1 - bx0 - 12, by1 - by0 - 36);
        sbctx.strokeStyle = 'rgba(232, 232, 232, 0.92)';
        sbctx.lineWidth = 2.6;
      }
      const dStep = 14;
      for (let x = bx0 - 220; x <= bx1 + 220; x += dStep) {
        sctx.beginPath();
        sctx.moveTo(x, by0 + 14);
        sctx.lineTo(x + 200, by1 - 14);
        sctx.moveTo(x + 200, by0 + 14);
        sctx.lineTo(x, by1 - 14);
        sctx.stroke();

        if (sbctx) {
          sbctx.beginPath();
          sbctx.moveTo(x, by0 + 14);
          sbctx.lineTo(x + 200, by1 - 14);
          sbctx.moveTo(x + 200, by0 + 14);
          sbctx.lineTo(x, by1 - 14);
          sbctx.stroke();
        }
      }
      sctx.restore();
      if (sbctx) {
        sbctx.restore();
        // Smooth raised upper & lower bumper trim borders
        sbctx.fillStyle = '#a6a6a6';
        sbctx.fillRect(bx0, by0 + 10, bx1 - bx0, 8);
        sbctx.fillRect(bx0, by1 - 18, bx1 - bx0, 8);
      }

      // --- C. Upper-right: Vintage Black Chuck 70 "ALL ★ STAR" Heel License Plate (x: 884..1020, y: 20..236) ---
      const px0 = 890;
      const py0 = 26;
      const pw = 124;
      const ph = 204;
      sctx.fillStyle = '#141518';
      sctx.fillRect(px0 - 6, py0 - 6, pw + 12, ph + 12);

      // Crisp inset cream vintage border frame
      sctx.strokeStyle = '#efe9dc';
      sctx.lineWidth = 3.5;
      drawRoundedRectPath(sctx, px0 + 10, py0 + 12, pw - 20, ph - 24, 8);
      sctx.stroke();

      // Authentic Chuck 70 badge typography
      const pcx = px0 + pw * 0.5;
      sctx.save();
      sctx.fillStyle = '#f4efe2';
      sctx.textAlign = 'center';
      sctx.textBaseline = 'middle';
      sctx.font = '800 13px "Arial Narrow", Arial, sans-serif';
      sctx.fillText('CONVERSE', pcx, py0 + 42);

      sctx.font = '900 22px Impact, "Arial Black", sans-serif';
      sctx.fillText('ALL', pcx - 24, py0 + 102);
      sctx.fillText('STAR', pcx + 24, py0 + 102);

      // Center 5-point star
      sctx.beginPath();
      for (let p = 0; p < 10; p++) {
        const r = p % 2 === 0 ? 11.5 : 4.8;
        const ang = -Math.PI / 2 + (p * Math.PI) / 5;
        const sx = pcx + Math.cos(ang) * r;
        const sy = py0 + 101 + Math.sin(ang) * r;
        if (p === 0) sctx.moveTo(sx, sy);
        else sctx.lineTo(sx, sy);
      }
      sctx.closePath();
      sctx.fill();

      // Horizontal vintage bars + "CHUCK 70" script line
      sctx.fillRect(px0 + 22, py0 + 62, pw - 44, 3);
      sctx.fillRect(px0 + 22, py0 + 132, pw - 44, 3);
      sctx.font = '700 13px Georgia, serif';
      sctx.fillText('CHUCK 70', pcx, py0 + 162);
      sctx.restore();

      if (sbctx) {
        sbctx.fillStyle = '#9e9e9e';
        sbctx.fillRect(px0 - 6, py0 - 6, pw + 12, ph + 12);
        sbctx.strokeStyle = '#e0e0e0';
        sbctx.lineWidth = 4;
        drawRoundedRectPath(sbctx, px0 + 10, py0 + 12, pw - 20, ph - 24, 8);
        sbctx.stroke();
      }
      if (srctx) {
        srctx.fillStyle = 'rgb(112, 112, 112)';
        srctx.fillRect(px0 - 6, py0 - 6, pw + 12, ph + 12);
      }

      // --- D. Lower half: Midsole Foxing Tape + Crisp Double Black Pinstripes + Dark Gum Outsole ---
      // Ring mapping: r0=502 (bottom), r1=462 (outsole lip), r2=423 (foxing bot), r3=384 (mid), r4=345 (upper pinstripe), r5=306 (top bevel), r6=266 (deck)
      const wallGrad = sctx.createLinearGradient(0, 290, 0, 462);
      wallGrad.addColorStop(0.0, egretShade);
      wallGrad.addColorStop(0.14, egretLight);
      wallGrad.addColorStop(0.84, egretBase);
      wallGrad.addColorStop(1.0, egretShade);
      sctx.fillStyle = wallGrad;
      sctx.fillRect(0, 260, sw, 202);

      // Subtle shadow crease where canvas upper meets rubber foxing
      const creaseGrad = sctx.createLinearGradient(0, 260, 0, 314);
      creaseGrad.addColorStop(0, 'rgba(28, 22, 18, 0.32)');
      creaseGrad.addColorStop(1, 'rgba(28, 22, 18, 0)');
      sctx.fillStyle = creaseGrad;
      sctx.fillRect(0, 260, sw, 54);

      // Iconic bold black Chuck 70 upper foxing pinstripe (at ring 4: y = 345)
      sctx.fillStyle = '#15161a';
      sctx.fillRect(0, 340, sw, 9);
      // Subtle lower hairline foxing stripe (near ring 2: y = 418)
      sctx.fillStyle = 'rgba(24, 24, 28, 0.48)';
      sctx.fillRect(0, 417, sw, 3);

      // Dark brown/gum vulcanized rubber outsole bottom edge (y: 456..512)
      sctx.fillStyle = isBlack ? '#1f1e1d' : '#3a2417';
      sctx.fillRect(0, 456, sw, sh - 456);
      // Fine outsole traction notches along the edge
      sctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
      for (let x = 0; x < sw; x += 12) {
        sctx.fillRect(x, 460, 5, sh - 460);
      }

      if (sbctx) {
        // Raised upper foxing molding lip + recessed black pinstripe groove
        sbctx.fillStyle = '#b4b4b4';
        sbctx.fillRect(0, 314, sw, 10);
        sbctx.fillStyle = '#585858';
        sbctx.fillRect(0, 340, sw, 9);
        sbctx.fillStyle = '#a0a0a0';
        sbctx.fillRect(0, 452, sw, 6);
        sbctx.fillStyle = '#626262';
        for (let x = 0; x < sw; x += 12) {
          sbctx.fillRect(x, 460, 5, sh - 460);
        }
      }
      if (srctx) {
        // Matte grippy rubber outsole bottom (~0.78 -> rgb 198)
        srctx.fillStyle = 'rgb(198, 198, 198)';
        srctx.fillRect(0, 456, sw, sh - 456);
      }

      this.shoeSoleTexture.needsUpdate = true;
      this.shoeSoleBumpTexture.needsUpdate = true;
      this.shoeSoleRoughnessTexture.needsUpdate = true;
    }

    // 2. Chuck 70 1024x512 Heavyweight 12oz Duck Canvas Upper Atlas:
    //    - Lower 70% (y: 154..502): main canvas upper + razor-sharp double contrast white stitching
    //    - Top-left 128x128 square (x: 16..144, y: 8..136): 1:1 circular medial All Star ankle patch
    //    - Top-mid-left (x: 170..445, y: 8..138): clean woven canvas tongue with top binding stitch
    //    - Top-mid-right (x: 470..722, y: 8..138): stitched eyestay facing strips
    //    - Top-right (x: 748..1000, y: 8..138): double-stitched heel counter backstay spine
    const uctx = this.shoeUpperCanvas.getContext('2d');
    const ubctx = this.shoeUpperBumpCanvas.getContext('2d');
    const urctx = this.shoeUpperRoughnessCanvas.getContext('2d');
    if (uctx) {
      const uw = this.shoeUpperCanvas.width;
      const uh = this.shoeUpperCanvas.height;
      // Rich vintage dark-roast espresso brown Chuck 70 canvas or deep classic black canvas
      const baseCanvasHex = isBlack ? '#191b20' : '#4b2d1d';
      uctx.fillStyle = baseCanvasHex;
      uctx.fillRect(0, 0, uw, uh);

      if (ubctx) {
        ubctx.fillStyle = '#7a7a7a';
        ubctx.fillRect(0, 0, uw, uh);
      }
      if (urctx) {
        // Matte 12oz woven duck canvas (~0.88 -> rgb 224)
        urctx.fillStyle = 'rgb(224, 224, 224)';
        urctx.fillRect(0, 0, uw, uh);
      }

      // Crisp fine 12oz duck canvas basket-weave across the entire 1024x512 atlas
      for (let y = 0; y < uh; y += 3) {
        uctx.fillStyle =
          y % 6 === 0
            ? isBlack
              ? 'rgba(255,255,255,0.028)'
              : 'rgba(255,234,210,0.036)'
            : 'rgba(0,0,0,0.055)';
        uctx.fillRect(0, y, uw, 1.5);
        if (ubctx) {
          ubctx.fillStyle = y % 6 === 0 ? 'rgba(176,176,176,0.48)' : 'rgba(88,88,88,0.42)';
          ubctx.fillRect(0, y, uw, 1.5);
        }
      }
      for (let x = 0; x < uw; x += 3) {
        uctx.fillStyle =
          x % 6 === 0
            ? isBlack
              ? 'rgba(255,255,255,0.022)'
              : 'rgba(255,238,218,0.028)'
            : 'rgba(0,0,0,0.048)';
        uctx.fillRect(x, 0, 1.5, uh);
        if (ubctx) {
          ubctx.fillStyle = x % 6 === 0 ? 'rgba(172,172,172,0.44)' : 'rgba(92,92,92,0.38)';
          ubctx.fillRect(x, 0, 1.5, uh);
        }
      }

      // Subtle natural ambient occlusion along the sole tuck (y: 462..512) and inner collar (y: 154..204)
      const soleAo = uctx.createLinearGradient(0, 460, 0, 504);
      soleAo.addColorStop(0, 'rgba(0, 0, 0, 0)');
      soleAo.addColorStop(1, 'rgba(0, 0, 0, 0.36)');
      uctx.fillStyle = soleAo;
      uctx.fillRect(0, 460, uw, 52);

      const collarInsideAo = uctx.createLinearGradient(0, 154, 0, 206);
      collarInsideAo.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
      collarInsideAo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      uctx.fillStyle = collarInsideAo;
      uctx.fillRect(0, 154, uw, 52);

      // --- A. Main Upper Razor-Sharp Chuck 70 Contrast Off-White Double Stitching ---
      // Visible outer upper spans y: 203 (collar rim) to 502 (sole tuck)
      const drawMainUpperStitches = (
        targetCtx: CanvasRenderingContext2D,
        stroke: string,
        lineWidth: number
      ) => {
        targetCtx.save();
        targetCtx.strokeStyle = stroke;
        targetCtx.setLineDash([5, 3.5]);
        targetCtx.lineWidth = lineWidth;
        targetCtx.lineCap = 'round';
        targetCtx.beginPath();

        // Top ankle collar binding double stitch (just below collar rim y = 203)
        targetCtx.moveTo(0, 212);
        targetCtx.lineTo(uw, 212);
        targetCtx.moveTo(0, 219);
        targetCtx.lineTo(uw, 219);

        // Iconic sweeping Chuck 70 wing/quarter-panel double stitching on BOTH sides
        [0, 5.5].forEach((off) => {
          // Side A (u: 0.17 -> 0.415 sweeping cleanly into eyestay)
          targetCtx.moveTo(uw * 0.175 + off, 492);
          targetCtx.quadraticCurveTo(uw * 0.255 + off, 392, uw * 0.405 + off * 0.6, 326);
          // Side B (u: 0.825 -> 0.585 sweeping cleanly into eyestay)
          targetCtx.moveTo(uw * 0.825 - off, 492);
          targetCtx.quadraticCurveTo(uw * 0.745 - off, 392, uw * 0.595 - off * 0.6, 326);
        });

        // Crisp vertical bar-tack reinforcement seam at quarter curve
        targetCtx.moveTo(uw * 0.365, 336);
        targetCtx.lineTo(uw * 0.365, 354);
        targetCtx.moveTo(uw * 0.635, 336);
        targetCtx.lineTo(uw * 0.635, 354);

        targetCtx.stroke();
        targetCtx.setLineDash([]);
        targetCtx.restore();
      };

      drawMainUpperStitches(uctx, 'rgba(244, 237, 224, 0.82)', 1.4);
      if (ubctx) drawMainUpperStitches(ubctx, 'rgba(232, 232, 232, 0.88)', 1.9);
      if (urctx) drawMainUpperStitches(urctx, 'rgb(196, 196, 196)', 1.7);

      // --- B. Top-Left 128x128 Square Tile (x: 16..144, y: 8..136): 1:1 Circular All Star Patch ---
      const pcx = 80;
      const pcy = 72;
      const pRad = 57;
      uctx.save();
      // Cream stitched canvas patch disc
      uctx.fillStyle = '#f2ecdf';
      uctx.beginPath();
      uctx.arc(pcx, pcy, pRad, 0, Math.PI * 2);
      uctx.fill();

      // Fine perimeter sewing stitch ring
      uctx.strokeStyle = 'rgba(130, 118, 100, 0.55)';
      uctx.setLineDash([4, 3]);
      uctx.lineWidth = 1.6;
      uctx.beginPath();
      uctx.arc(pcx, pcy, pRad - 4.5, 0, Math.PI * 2);
      uctx.stroke();
      uctx.setLineDash([]);

      // Classic vintage navy double border ring
      uctx.strokeStyle = '#1b355c';
      uctx.lineWidth = 3.6;
      uctx.beginPath();
      uctx.arc(pcx, pcy, pRad - 11, 0, Math.PI * 2);
      uctx.stroke();

      uctx.strokeStyle = '#b91c1c';
      uctx.lineWidth = 1.6;
      uctx.beginPath();
      uctx.arc(pcx, pcy, pRad - 17, 0, Math.PI * 2);
      uctx.stroke();

      // Center crisp 5-point Chuck Taylor All Star
      uctx.fillStyle = '#1b355c';
      uctx.beginPath();
      for (let p = 0; p < 10; p++) {
        const r = p % 2 === 0 ? 22 : 9.2;
        const ang = -Math.PI / 2 + (p * Math.PI) / 5;
        const sx = pcx + Math.cos(ang) * r;
        const sy = pcy + Math.sin(ang) * r;
        if (p === 0) uctx.moveTo(sx, sy);
        else uctx.lineTo(sx, sy);
      }
      uctx.closePath();
      uctx.fill();

      // Classic top/bottom micro lettering
      uctx.fillStyle = '#1b355c';
      uctx.font = '800 9.5px Arial, sans-serif';
      uctx.textAlign = 'center';
      uctx.textBaseline = 'middle';
      uctx.fillText('CONVERSE', pcx, pcy - 28);
      uctx.fillStyle = '#991b1b';
      uctx.font = '800 9px Arial, sans-serif';
      uctx.fillText('ALL STAR', pcx, pcy + 29);
      uctx.restore();

      if (ubctx) {
        ubctx.fillStyle = '#b8b8b8';
        ubctx.beginPath();
        ubctx.arc(pcx, pcy, pRad, 0, Math.PI * 2);
        ubctx.fill();
      }
      if (urctx) {
        urctx.fillStyle = 'rgb(172, 172, 172)';
        urctx.beginPath();
        urctx.arc(pcx, pcy, pRad, 0, Math.PI * 2);
        urctx.fill();
      }

      // --- C. Top-Mid-Left Tile (x: 175..440, y: 12..135): Clean Recessed Tongue ---
      // Soft side shadow along tongue borders so it sits recessed behind eyestays
      const tgLeftAo = uctx.createLinearGradient(175, 0, 212, 0);
      tgLeftAo.addColorStop(0, 'rgba(0, 0, 0, 0.34)');
      tgLeftAo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      uctx.fillStyle = tgLeftAo;
      uctx.fillRect(175, 10, 38, 130);

      const tgRightAo = uctx.createLinearGradient(440, 0, 403, 0);
      tgRightAo.addColorStop(0, 'rgba(0, 0, 0, 0.34)');
      tgRightAo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      uctx.fillStyle = tgRightAo;
      uctx.fillRect(402, 10, 38, 130);

      // Subtle white top binding stitch along rounded tongue top (y = 20)
      uctx.save();
      uctx.strokeStyle = 'rgba(244, 237, 224, 0.72)';
      uctx.setLineDash([5, 3]);
      uctx.lineWidth = 1.6;
      uctx.beginPath();
      uctx.moveTo(182, 21);
      uctx.lineTo(432, 21);
      uctx.stroke();
      uctx.restore();

      // --- D. Top-Mid-Right Tile (x: 474..716, y: 12..135): Raised Stitched Eyestay Strips ---
      // tu = 0 (x = 479) is inner throat edge; tu = 1 (x = 712) is outer stitched edge
      const esInnerAo = uctx.createLinearGradient(474, 0, 498, 0);
      esInnerAo.addColorStop(0, 'rgba(0, 0, 0, 0.32)');
      esInnerAo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      uctx.fillStyle = esInnerAo;
      uctx.fillRect(474, 10, 26, 130);

      const esOuterAo = uctx.createLinearGradient(716, 0, 696, 0);
      esOuterAo.addColorStop(0, 'rgba(0, 0, 0, 0.28)');
      esOuterAo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      uctx.fillStyle = esOuterAo;
      uctx.fillRect(696, 10, 22, 130);

      const drawEyestayStitch = (targetCtx: CanvasRenderingContext2D, stroke: string, wLine: number) => {
        targetCtx.save();
        targetCtx.strokeStyle = stroke;
        targetCtx.setLineDash([5, 3.5]);
        targetCtx.lineWidth = wLine;
        targetCtx.beginPath();
        // Crisp outer edge stitch line
        targetCtx.moveTo(695, 14);
        targetCtx.lineTo(695, 134);
        // Subtle inner throat reinforcement stitch
        targetCtx.moveTo(494, 14);
        targetCtx.lineTo(494, 134);
        targetCtx.stroke();
        targetCtx.setLineDash([]);
        targetCtx.restore();
      };
      drawEyestayStitch(uctx, 'rgba(244, 237, 224, 0.84)', 1.8);
      if (ubctx) drawEyestayStitch(ubctx, 'rgba(235, 235, 235, 0.9)', 2.4);

      // --- E. Top-Right Tile (x: 752..994, y: 12..135): Double-Stitched Heel Counter Backstay ---
      uctx.fillStyle = isBlack ? 'rgba(0, 0, 0, 0.16)' : 'rgba(24, 12, 6, 0.16)';
      uctx.fillRect(752, 10, 242, 130);
      const drawHeelStripStitch = (targetCtx: CanvasRenderingContext2D, stroke: string, wLine: number) => {
        targetCtx.save();
        targetCtx.strokeStyle = stroke;
        targetCtx.setLineDash([5, 3.5]);
        targetCtx.lineWidth = wLine;
        targetCtx.beginPath();
        [774, 784, 964, 974].forEach((sx) => {
          targetCtx.moveTo(sx, 14);
          targetCtx.lineTo(sx, 134);
        });
        targetCtx.stroke();
        targetCtx.setLineDash([]);
        targetCtx.restore();
      };
      drawHeelStripStitch(uctx, 'rgba(244, 237, 224, 0.8)', 1.7);
      if (ubctx) drawHeelStripStitch(ubctx, 'rgba(235, 235, 235, 0.88)', 2.2);

      this.shoeUpperTexture.needsUpdate = true;
      this.shoeUpperBumpTexture.needsUpdate = true;
      this.shoeUpperRoughnessTexture.needsUpdate = true;
    }
  }

  redrawSockTexture(): void {
    const ctx = this.sockCanvas.getContext('2d');
    if (!ctx) return;
    const w = this.sockCanvas.width;
    const h = this.sockCanvas.height;
    ctx.fillStyle = '#18181b';
    ctx.fillRect(0, 0, w, h);
    for (let row = 0; row < 6; row++) {
      const y = row * 42 + 12;
      ctx.fillStyle = row % 2 === 0 ? '#dc2626' : '#e2e8f0';
      ctx.fillRect(0, y, w, 6);
      ctx.fillStyle = row % 2 === 0 ? '#f8fafc' : '#b91c1c';
      for (let x = 0; x < w; x += 24) {
        ctx.beginPath();
        ctx.moveTo(x + 12, y + 9);
        ctx.lineTo(x + 22, y + 20);
        ctx.lineTo(x + 12, y + 31);
        ctx.lineTo(x + 2, y + 20);
        ctx.closePath();
        ctx.fill();
      }
    }
    this.sockTexture.needsUpdate = true;
  }

  redrawDogTagTextures(state: AvatarState): void {
    const pctx = this.dogTagPhotoCanvas.getContext('2d');
    if (pctx) {
      const pw = this.dogTagPhotoCanvas.width;
      const ph = this.dogTagPhotoCanvas.height;

      const plateGrad = pctx.createLinearGradient(0, 0, pw, ph);
      plateGrad.addColorStop(0, '#dcd8cf');
      plateGrad.addColorStop(0.5, '#ece9e1');
      plateGrad.addColorStop(1, '#c8c3b8');
      pctx.fillStyle = plateGrad;
      pctx.fillRect(0, 0, pw, ph);

      if (state.dogTagImage) {
        const img = state.dogTagImage;
        const scale = Math.max((pw * 0.9) / img.width, (ph * 0.74) / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        pctx.save();
        drawRoundedRectPath(pctx, pw * 0.05, ph * 0.19, pw * 0.9, ph * 0.74, 36);
        pctx.clip();
        pctx.filter = 'grayscale(100%) sepia(55%) contrast(125%) brightness(92%)';
        pctx.drawImage(img, (pw - dw) / 2, ph * 0.19 + (ph * 0.74 - dh) / 2, dw, dh);
        pctx.restore();
      } else {
        pctx.save();
        drawRoundedRectPath(pctx, pw * 0.06, ph * 0.19, pw * 0.88, ph * 0.73, 36);
        pctx.clip();

        const engraveDark = '#3d2f22';
        const engraveMid = '#6b5642';

        pctx.fillStyle = engraveDark;
        pctx.beginPath();
        pctx.ellipse(pw * 0.52, ph * 0.39, 138, 175, -0.04, 0, Math.PI * 2);
        pctx.fill();
        pctx.fillRect(pw * 0.25, ph * 0.42, 74, ph * 0.48);
        pctx.fillRect(pw * 0.66, ph * 0.42, 68, ph * 0.34);

        pctx.fillStyle = engraveMid;
        pctx.beginPath();
        pctx.moveTo(pw * 0.14, ph * 0.92);
        pctx.quadraticCurveTo(pw * 0.24, ph * 0.63, pw * 0.52, ph * 0.62);
        pctx.quadraticCurveTo(pw * 0.82, ph * 0.63, pw * 0.92, ph * 0.92);
        pctx.closePath();
        pctx.fill();

        pctx.strokeStyle = '#dfd9ce';
        pctx.lineWidth = 2.5;
        for (let by = ph * 0.68; by < ph * 0.9; by += 34) {
          for (let bx = pw * 0.2; bx < pw * 0.86; bx += 38) {
            pctx.beginPath();
            pctx.arc(bx + (Math.floor(by / 34) % 2) * 14, by, 9, 0, Math.PI * 2);
            pctx.stroke();
          }
        }

        const faceGrad = pctx.createRadialGradient(
          pw * 0.51,
          ph * 0.44,
          15,
          pw * 0.51,
          ph * 0.46,
          115
        );
        faceGrad.addColorStop(0, '#ded7ca');
        faceGrad.addColorStop(0.75, '#bfa990');
        faceGrad.addColorStop(1, '#8c745c');
        pctx.fillStyle = faceGrad;
        pctx.beginPath();
        pctx.ellipse(pw * 0.51, ph * 0.46, 98, 110, 0, 0, Math.PI * 2);
        pctx.fill();

        pctx.fillStyle = engraveDark;
        pctx.beginPath();
        pctx.moveTo(pw * 0.3, ph * 0.38);
        pctx.quadraticCurveTo(pw * 0.51, ph * 0.26, pw * 0.72, ph * 0.38);
        pctx.lineTo(pw * 0.68, ph * 0.43);
        pctx.quadraticCurveTo(pw * 0.58, ph * 0.39, pw * 0.52, ph * 0.44);
        pctx.quadraticCurveTo(pw * 0.44, ph * 0.39, pw * 0.34, ph * 0.43);
        pctx.closePath();
        pctx.fill();

        pctx.fillStyle = engraveDark;
        pctx.beginPath();
        pctx.ellipse(pw * 0.42, ph * 0.468, 15, 9, -0.05, 0, Math.PI * 2);
        pctx.ellipse(pw * 0.6, ph * 0.464, 15, 9, 0.05, 0, Math.PI * 2);
        pctx.fill();

        pctx.strokeStyle = engraveDark;
        pctx.lineWidth = 5.5;
        pctx.beginPath();
        pctx.moveTo(pw * 0.43, ph * 0.548);
        pctx.quadraticCurveTo(pw * 0.51, ph * 0.586, pw * 0.6, ph * 0.545);
        pctx.stroke();

        pctx.fillStyle = '#d3c8b8';
        pctx.strokeStyle = engraveDark;
        pctx.lineWidth = 5;
        drawRoundedRectPath(pctx, pw * 0.16, ph * 0.435, 118, 22, 11);
        pctx.fill();
        pctx.stroke();
        pctx.save();
        pctx.translate(pw * 0.22, ph * 0.46);
        pctx.rotate(-0.42);
        drawRoundedRectPath(pctx, -20, -24, 105, 22, 11);
        pctx.fill();
        pctx.stroke();
        pctx.restore();
        pctx.restore();
      }

      pctx.strokeStyle = 'rgba(42, 46, 52, 0.55)';
      pctx.lineWidth = 8;
      pctx.beginPath();
      pctx.arc(pw * 0.5, ph * 0.1115, 56, 0, Math.PI * 2);
      pctx.stroke();
      this.dogTagPhotoTexture.needsUpdate = true;
    }

    const tctx = this.dogTagTextCanvas.getContext('2d');
    if (tctx) {
      const tw = this.dogTagTextCanvas.width;
      const th = this.dogTagTextCanvas.height;

      const steelGrad = tctx.createLinearGradient(0, 0, tw, th);
      steelGrad.addColorStop(0, '#c6cbd0');
      steelGrad.addColorStop(0.45, '#e2e6ea');
      steelGrad.addColorStop(1, '#aeb5bc');
      tctx.fillStyle = steelGrad;
      tctx.fillRect(0, 0, tw, th);

      tctx.save();
      tctx.translate(tw * 0.5, th * 0.57);
      tctx.rotate(-Math.PI / 2);
      tctx.textAlign = 'center';
      tctx.textBaseline = 'middle';
      tctx.font = '800 54px "Courier New", monospace';

      const lines = ['GEETA', 'GLORIA', 'FOLABESSY'];
      lines.forEach((txt, idx) => {
        const ly = (idx - 1) * 66;
        tctx.fillStyle = 'rgba(40, 46, 54, 0.72)';
        tctx.fillText(txt, 3, ly + 4);
        tctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
        tctx.fillText(txt, -2, ly - 2);
        tctx.fillStyle = '#cfd5db';
        tctx.fillText(txt, 0, ly);
      });
      tctx.restore();

      tctx.strokeStyle = 'rgba(42, 46, 52, 0.55)';
      tctx.lineWidth = 8;
      tctx.beginPath();
      tctx.arc(tw * 0.5, th * 0.1115, 56, 0, Math.PI * 2);
      tctx.stroke();
      this.dogTagTextTexture.needsUpdate = true;
    }
  }

  dispose(): void {
    this.skinTexture.dispose();
    this.skinBumpTexture.dispose();
    this.skinRoughnessTexture.dispose();
    this.bodySkinTexture.dispose();
    this.bodySkinBumpTexture.dispose();
    this.fingernailTexture.dispose();
    this.hairTexture.dispose();
    this.hairBumpTexture.dispose();
    this.hairRoughnessTexture.dispose();
    this.shirtTexture.dispose();
    this.cottonBumpTexture.dispose();
    this.jacketTexture.dispose();
    this.pantsTexture.dispose();
    this.pantsCuffTexture.dispose();
    this.pantsCuffBumpTexture.dispose();
    this.leatherPatchTexture.dispose();
    this.denimBumpTexture.dispose();
    this.denimRoughnessTexture.dispose();
    this.leatherBumpTexture.dispose();
    this.metalBumpTexture.dispose();
    this.dogTagPhotoTexture.dispose();
    this.dogTagTextTexture.dispose();
    this.sockTexture.dispose();
    this.shoeSoleTexture.dispose();
    this.shoeSoleBumpTexture.dispose();
    this.shoeSoleRoughnessTexture.dispose();
    this.shoeUpperTexture.dispose();
    this.shoeUpperBumpTexture.dispose();
    this.shoeUpperRoughnessTexture.dispose();
  }
}
