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

      // Raised micro-strokes for eyebrow hairs and recessed eyelid creases
      const eyeY = h * 0.494;
      const eyeOffset = w * 0.064;
      const browY = h * 0.456;
      [-1, 1].forEach((side) => {
        const ex = w * 0.5 + side * eyeOffset;
        bctx.strokeStyle = 'rgba(182, 182, 182, 0.55)';
        bctx.lineWidth = 2.0;
        const browStart = w * 0.5 + side * 19;
        const browEnd = ex + side * 41;
        for (let b = 0; b < 26; b++) {
          const t = b / 25;
          const bx = browStart + (browEnd - browStart) * t;
          const by = browY + 4 - Math.sin(t * Math.PI) * 3.8 - t * 2.5;
          bctx.beginPath();
          bctx.moveTo(bx, by + 4);
          bctx.lineTo(bx + side * 5.5, by - 4.5);
          bctx.stroke();
        }

        // Upper eyelid crease depth
        bctx.strokeStyle = 'rgba(62, 62, 62, 0.75)';
        bctx.lineWidth = 2.2;
        bctx.beginPath();
        bctx.moveTo(ex - side * 27, eyeY - 6);
        bctx.quadraticCurveTo(ex, eyeY - 21, ex + side * 28, eyeY - 7);
        bctx.stroke();
      });

      // Subtle alar crease & nostril depth
      const noseTipY = h * 0.573;
      [-1, 1].forEach((side) => {
        bctx.strokeStyle = 'rgba(72, 72, 72, 0.65)';
        bctx.lineWidth = 2.8;
        bctx.beginPath();
        bctx.arc(
          w * 0.5 + side * 37,
          noseTipY + 4,
          15,
          side === -1 ? Math.PI * 0.58 : -Math.PI * 0.12,
          side === -1 ? Math.PI * 1.12 : Math.PI * 0.42
        );
        bctx.stroke();
      });

      // Vertical micro-creases across full lips
      const lipY = h * (47 / 72);
      bctx.strokeStyle = 'rgba(84, 84, 84, 0.45)';
      bctx.lineWidth = 1.4;
      for (let i = -18; i <= 18; i++) {
        const lx = w * 0.5 + i * 2.7;
        const span = Math.max(4, 15 - Math.abs(i) * 0.55);
        bctx.beginPath();
        bctx.moveTo(lx, lipY - span * 0.55);
        bctx.quadraticCurveTo(lx + (i > 0 ? 1 : -1), lipY + 2, lx, lipY + span);
        bctx.stroke();
      }
      bctx.strokeStyle = 'rgba(42, 42, 42, 0.85)';
      bctx.lineWidth = 3.0;
      bctx.beginPath();
      bctx.moveTo(w * 0.5 - 56, lipY);
      bctx.quadraticCurveTo(w * 0.5, lipY + 2.8, w * 0.5 + 56, lipY);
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
      const eyeY = h * 0.494;
      const eyeOffset = w * 0.064;
      const browY = h * 0.456;
      [-1, 1].forEach((side) => {
        const ex = w * 0.5 + side * eyeOffset;
        rctx.strokeStyle = 'rgb(224, 224, 224)';
        rctx.lineCap = 'round';
        rctx.lineWidth = 12;
        rctx.beginPath();
        rctx.moveTo(w * 0.5 + side * 19, browY + 4);
        rctx.quadraticCurveTo(ex + side * 4, browY - 2, ex + side * 41, browY + 1);
        rctx.stroke();

        // Wet glossy cornea & sclera
        rctx.fillStyle = 'rgb(30, 30, 30)';
        rctx.beginPath();
        rctx.moveTo(ex - side * 31, eyeY + 2);
        rctx.quadraticCurveTo(ex, eyeY - 17, ex + side * 31, eyeY + 1);
        rctx.quadraticCurveTo(ex, eyeY + 13, ex - side * 31, eyeY + 2);
        rctx.closePath();
        rctx.fill();
      });

      // Softly moist lips (~0.36 -> 92)
      const lipY = h * (47 / 72);
      rctx.fillStyle = 'rgb(94, 94, 94)';
      rctx.beginPath();
      rctx.ellipse(w * 0.5, lipY + 4, 54, 20, 0, 0, Math.PI * 2);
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

    // Seamless vertical base tone (identical colors at y=0 and y=h so RepeatWrapping has zero seam)
    const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
    baseGrad.addColorStop(0, '#0a0b0e');
    baseGrad.addColorStop(0.5, '#15171d');
    baseGrad.addColorStop(1, '#0a0b0e');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    if (bctx) {
      bctx.fillStyle = '#707070';
      bctx.fillRect(0, 0, w, h);
    }
    if (rctx) {
      // Base strand roughness (~0.56 -> rgb 143)
      rctx.fillStyle = 'rgb(144, 144, 144)';
      rctx.fillRect(0, 0, w, h);
    }

    // Draw periodic multi-layered wavy strands across albedo, bump, and roughness simultaneously
    const strandCount = 380;
    for (let i = 0; i < strandCount; i++) {
      const baseX = (i / strandCount) * w;
      const hash = (i * 37 + 13) % 100;
      const lw = 1.0 + (i % 3) * 0.55;
      const sway = Math.sin(i * 0.85) * 7.0;

      if (hash > 84) {
        ctx.strokeStyle = 'rgba(78, 76, 74, 0.36)';
      } else if (hash > 56) {
        ctx.strokeStyle = 'rgba(42, 44, 52, 0.5)';
      } else if (hash > 28) {
        ctx.strokeStyle = 'rgba(18, 20, 24, 0.68)';
      } else {
        ctx.strokeStyle = 'rgba(4, 5, 7, 0.88)';
      }
      ctx.lineWidth = lw;

      const bumpLum = hash > 70 ? 215 : hash > 40 ? 156 : 74;
      const roughLum = hash > 74 ? 94 : hash > 42 ? 132 : 182;

      // Mirror draw near horizontal borders so strands crossing x=0/w tile seamlessly
      const offsets = baseX < 10 ? [0, w] : baseX > w - 10 ? [0, -w] : [0];
      for (const ox of offsets) {
        const x = baseX + ox;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.bezierCurveTo(x + sway, h * 0.33, x - sway, h * 0.66, x, h);
        ctx.stroke();

        if (bctx) {
          bctx.strokeStyle = `rgba(${bumpLum},${bumpLum},${bumpLum},0.72)`;
          bctx.lineWidth = lw * 1.1;
          bctx.beginPath();
          bctx.moveTo(x, 0);
          bctx.bezierCurveTo(x + sway, h * 0.33, x - sway, h * 0.66, x, h);
          bctx.stroke();
        }
        if (rctx) {
          rctx.strokeStyle = `rgba(${roughLum},${roughLum},${roughLum},0.78)`;
          rctx.lineWidth = lw * 1.15;
          rctx.beginPath();
          rctx.moveTo(x, 0);
          rctx.bezierCurveTo(x + sway, h * 0.33, x - sway, h * 0.66, x, h);
          rctx.stroke();
        }
      }
    }

    // Subtle soft anisotropic sheen band (zero opacity at top & bottom edges for seamless tiling)
    const sheen = ctx.createLinearGradient(0, h * 0.18, 0, h * 0.56);
    sheen.addColorStop(0, 'rgba(116, 114, 110, 0)');
    sheen.addColorStop(0.5, 'rgba(116, 114, 110, 0.12)');
    sheen.addColorStop(1, 'rgba(116, 114, 110, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, h * 0.18, w, h * 0.38);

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

    // Feathered natural swept-back hairline with irregular baby hairs (matches raised hair shell)
    const hairlineGrad = ctx.createLinearGradient(0, h * 0.12, 0, h * 0.31);
    hairlineGrad.addColorStop(0, 'rgba(13, 14, 17, 0.92)');
    hairlineGrad.addColorStop(0.52, 'rgba(16, 16, 19, 0.46)');
    hairlineGrad.addColorStop(0.82, 'rgba(24, 21, 20, 0.14)');
    hairlineGrad.addColorStop(1, 'rgba(24, 21, 20, 0)');
    ctx.fillStyle = hairlineGrad;
    ctx.fillRect(w * 0.2, h * 0.12, w * 0.6, h * 0.19);

    ctx.save();
    for (let bh = 0; bh < 95; bh++) {
      const f = (bh / 94) * 2 - 1;
      const hx = w * (0.5 + f * 0.22);
      const archY = h * (0.278 - Math.cos(f * 2.1) * 0.015 + Math.abs(f) * 0.025);
      const len = 10 + ((bh * 17) % 14);
      const drift = Math.sin(bh * 1.7) * 5;
      ctx.strokeStyle = bh % 3 === 0 ? 'rgba(18, 17, 19, 0.34)' : 'rgba(26, 22, 22, 0.2)';
      ctx.lineWidth = 1.2 + (bh % 2) * 0.6;
      ctx.beginPath();
      ctx.moveTo(hx, archY - len * 0.6);
      ctx.quadraticCurveTo(hx + drift * 0.6, archY, hx + drift, archY + len * 0.55);
      ctx.stroke();
    }
    ctx.restore();

    // Soft forehead micro-expression lines & warm forehead glow
    const foreheadGlow = ctx.createRadialGradient(w * 0.5, h * 0.375, 10, w * 0.5, h * 0.375, 86);
    foreheadGlow.addColorStop(0, 'rgba(255, 232, 206, 0.16)');
    foreheadGlow.addColorStop(1, 'rgba(255, 232, 206, 0)');
    ctx.fillStyle = foreheadGlow;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.375, 84, 46, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(116, 72, 46, 0.12)';
    ctx.lineWidth = 1.4;
    [0.342, 0.374].forEach((yf) => {
      ctx.beginPath();
      ctx.moveTo(w * 0.425, h * yf);
      ctx.quadraticCurveTo(w * 0.5, h * yf - 3, w * 0.575, h * yf);
      ctx.stroke();
    });

    // Subtle warm cheek flush + slim cheek contour shadow
    [-1, 1].forEach((side) => {
      const cheekGrad = ctx.createRadialGradient(
        w * 0.5 + side * 66,
        h * 0.548,
        4,
        w * 0.5 + side * 66,
        h * 0.548,
        38
      );
      cheekGrad.addColorStop(0, 'rgba(184, 98, 70, 0.11)');
      cheekGrad.addColorStop(1, 'rgba(184, 98, 70, 0)');
      ctx.fillStyle = cheekGrad;
      ctx.beginPath();
      ctx.ellipse(w * 0.5 + side * 66, h * 0.548, 38, 25, side * -0.25, 0, Math.PI * 2);
      ctx.fill();

      // Subtle cheekbone underside hollow for sculpted 3D depth
      const hollowGrad = ctx.createRadialGradient(
        w * 0.5 + side * 78,
        h * 0.612,
        4,
        w * 0.5 + side * 78,
        h * 0.612,
        40
      );
      hollowGrad.addColorStop(0, 'rgba(72, 42, 26, 0.09)');
      hollowGrad.addColorStop(1, 'rgba(72, 42, 26, 0)');
      ctx.fillStyle = hollowGrad;
      ctx.beginPath();
      ctx.ellipse(w * 0.5 + side * 78, h * 0.612, 34, 24, side * 0.2, 0, Math.PI * 2);
      ctx.fill();
    });

    // Expressive dark almond eyes, brows, nose & lips (skip hard procedural features when user photo is projected to avoid ghosting)
    if (!state.faceImage) {
    const eyeY = h * 0.494;
    const eyeOffset = w * 0.064;
    [-1, 1].forEach((side) => {
      const ex = w * 0.5 + side * eyeOffset;
      const socketGrad = ctx.createRadialGradient(ex, eyeY - 2, 5, ex, eyeY, 40);
      socketGrad.addColorStop(0, 'rgba(76, 44, 28, 0.17)');
      socketGrad.addColorStop(0.65, 'rgba(98, 58, 36, 0.07)');
      socketGrad.addColorStop(1, 'rgba(98, 58, 36, 0)');
      ctx.fillStyle = socketGrad;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 38, 24, 0, 0, Math.PI * 2);
      ctx.fill();

      // Straight, calm, focused eyebrows sitting close above the eyes (denser inner, softer tail)
      const browY = h * 0.456;
      const browStart = w * 0.5 + side * 19;
      const browEnd = ex + side * 41;
      ctx.save();
      const browGrad = ctx.createLinearGradient(browStart, browY, browEnd, browY);
      browGrad.addColorStop(0, 'rgba(22, 18, 16, 0.78)');
      browGrad.addColorStop(0.55, 'rgba(26, 21, 18, 0.68)');
      browGrad.addColorStop(1, 'rgba(38, 30, 26, 0.24)');
      ctx.strokeStyle = browGrad;
      ctx.lineCap = 'round';
      ctx.lineWidth = 8.4;
      ctx.beginPath();
      ctx.moveTo(browStart, browY + 4);
      ctx.quadraticCurveTo(ex + side * 3, browY - 2.2, browEnd, browY + 1);
      ctx.stroke();

      ctx.lineWidth = 1.65;
      for (let b = 0; b < 28; b++) {
        const t = b / 27;
        const bx = browStart + (browEnd - browStart) * t;
        const by = browY + 4 - Math.sin(t * Math.PI) * 3.8 - t * 2.5;
        const alpha = 0.62 * (1 - t * 0.48);
        ctx.strokeStyle = `rgba(18, 15, 14, ${alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.moveTo(bx, by + 4.2);
        ctx.lineTo(bx + side * 5.2, by - 4.0);
        ctx.stroke();
      }
      ctx.restore();

      // Almond eye sclera, subtle inner caruncle, deep espresso-brown iris & dual catchlights
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(ex - side * 31, eyeY + 2.5);
      ctx.quadraticCurveTo(ex - side * 3, eyeY - 17, ex + side * 31, eyeY + 0.5);
      ctx.quadraticCurveTo(ex, eyeY + 13.5, ex - side * 31, eyeY + 2.5);
      ctx.closePath();

      const scleraGrad = ctx.createRadialGradient(ex, eyeY, 6, ex, eyeY, 32);
      scleraGrad.addColorStop(0, '#f4efe7');
      scleraGrad.addColorStop(0.75, '#e6ddd1');
      scleraGrad.addColorStop(1, '#c8b4a6');
      ctx.fillStyle = scleraGrad;
      ctx.fill();
      ctx.clip();

      // Inner tear-duct caruncle hint
      ctx.fillStyle = 'rgba(188, 118, 108, 0.55)';
      ctx.beginPath();
      ctx.ellipse(ex - side * 27, eyeY + 2, 5.2, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Deep dark-brown iris with outer limbal ring & warm chestnut lower light bounce
      ctx.fillStyle = '#120a07';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY - 0.5, 13.4, 17.6, 0, 0, Math.PI * 2);
      ctx.fill();

      const irisGrad = ctx.createRadialGradient(ex, eyeY + 2, 3, ex, eyeY, 15);
      irisGrad.addColorStop(0, '#1c100a');
      irisGrad.addColorStop(0.55, '#3b2013');
      irisGrad.addColorStop(1, '#100806');
      ctx.fillStyle = irisGrad;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY + 0.5, 11.4, 15.0, 0, 0, Math.PI * 2);
      ctx.fill();

      // Pupil
      ctx.fillStyle = '#060404';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY - 0.5, 6.2, 8.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Upper eyelid shadow cast softly across top of sclera & iris
      const lidShadow = ctx.createLinearGradient(0, eyeY - 17, 0, eyeY - 4);
      lidShadow.addColorStop(0, 'rgba(18, 10, 8, 0.52)');
      lidShadow.addColorStop(1, 'rgba(18, 10, 8, 0)');
      ctx.fillStyle = lidShadow;
      ctx.fillRect(ex - 34, eyeY - 18, 68, 16);

      // Primary & secondary studio corneal catchlights
      ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
      ctx.beginPath();
      ctx.ellipse(ex - 4.2, eyeY - 4.6, 2.7, 3.6, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255, 248, 240, 0.58)';
      ctx.beginPath();
      ctx.ellipse(ex + 4.4, eyeY + 4.4, 1.3, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Crisp upper lash line
      ctx.strokeStyle = '#140f0d';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ex - side * 31, eyeY + 2.5);
      ctx.quadraticCurveTo(ex - side * 3, eyeY - 17, ex + side * 31, eyeY + 0.5);
      ctx.stroke();

      // Defined natural upper eyelid crease sitting close above the lash line
      ctx.strokeStyle = 'rgba(64, 34, 20, 0.42)';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(ex - side * 26, eyeY - 5.5);
      ctx.quadraticCurveTo(ex, eyeY - 21.5, ex + side * 28, eyeY - 6.5);
      ctx.stroke();

      // Soft lower eyelid rim & subtle under-eye contour
      ctx.strokeStyle = 'rgba(92, 52, 34, 0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ex - side * 24, eyeY + 12);
      ctx.quadraticCurveTo(ex, eyeY + 16.5, ex + side * 25, eyeY + 11);
      ctx.stroke();
    });

    // Nose shading: medium-broad bridge widening to a soft fuller rounded tip & flared alae
    const noseTipY = h * 0.573;
    const noseBridgeShadow = ctx.createLinearGradient(w * 0.45, 0, w * 0.55, 0);
    noseBridgeShadow.addColorStop(0, 'rgba(84, 46, 26, 0.14)');
    noseBridgeShadow.addColorStop(0.28, 'rgba(255, 232, 208, 0.06)');
    noseBridgeShadow.addColorStop(0.5, 'rgba(255, 236, 214, 0.11)');
    noseBridgeShadow.addColorStop(0.72, 'rgba(255, 232, 208, 0.06)');
    noseBridgeShadow.addColorStop(1, 'rgba(84, 46, 26, 0.12)');
    ctx.fillStyle = noseBridgeShadow;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, noseTipY - 24, 28, 44, 0, 0, Math.PI * 2);
    ctx.fill();

    const noseTipGlow = ctx.createRadialGradient(w * 0.5, noseTipY - 2, 3, w * 0.5, noseTipY, 19);
    noseTipGlow.addColorStop(0, 'rgba(255, 234, 212, 0.06)');
    noseTipGlow.addColorStop(0.65, 'rgba(255, 224, 198, 0.02)');
    noseTipGlow.addColorStop(1, 'rgba(255, 224, 198, 0)');
    ctx.fillStyle = noseTipGlow;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, noseTipY - 2, 18, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft underside shadow beneath fuller rounded nose tip
    const underNoseShadow = ctx.createRadialGradient(w * 0.5, noseTipY + 15, 4, w * 0.5, noseTipY + 15, 30);
    underNoseShadow.addColorStop(0, 'rgba(66, 34, 20, 0.16)');
    underNoseShadow.addColorStop(1, 'rgba(66, 34, 20, 0)');
    ctx.fillStyle = underNoseShadow;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, noseTipY + 15, 30, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    [-1, 1].forEach((side) => {
      ctx.strokeStyle = 'rgba(78, 42, 24, 0.18)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(
        w * 0.5 + side * 32,
        noseTipY + 4,
        13,
        side === -1 ? Math.PI * 0.58 : -Math.PI * 0.12,
        side === -1 ? Math.PI * 1.12 : Math.PI * 0.42
      );
      ctx.stroke();

      ctx.fillStyle = 'rgba(42, 20, 14, 0.4)';
      ctx.beginPath();
      ctx.ellipse(w * 0.5 + side * 19.5, noseTipY + 13, 8.8, 4.4, side * 0.2, 0, Math.PI * 2);
      ctx.fill();
    });

    // Philtrum dip + very faint natural light mustache shadow matching the 3 portraits
    ctx.fillStyle = 'rgba(84, 48, 30, 0.1)';
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.614, 6.8, 12, 0, 0, Math.PI * 2);
    ctx.fill();

    const lipY = h * (47 / 72);
    ctx.save();
    for (let s = 0; s < 56; s++) {
      const f = (s / 55) * 2 - 1;
      if (Math.abs(f) < 0.1) continue;
      const sx = w * 0.5 + f * 52;
      const sy = lipY - 19 + Math.abs(f) * 9 + ((s * 7) % 5);
      ctx.fillStyle = 'rgba(38, 26, 22, 0.13)';
      ctx.fillRect(sx, sy, 1.4, 3.2);
    }
    ctx.restore();

    // Mentolabial shadow & subtle sparse chin stubble matching the 3 portraits
    const mentoGrad = ctx.createRadialGradient(w * 0.5, h * 0.706, 2, w * 0.5, h * 0.706, 42);
    mentoGrad.addColorStop(0, 'rgba(78, 44, 26, 0.16)');
    mentoGrad.addColorStop(1, 'rgba(78, 44, 26, 0)');
    ctx.fillStyle = mentoGrad;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.706, 44, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    for (let c = 0; c < 44; c++) {
      const f = (c / 43) * 2 - 1;
      const cx = w * 0.5 + f * 30;
      const cy = h * 0.758 + ((c * 13) % 14) - Math.abs(f) * 5;
      ctx.fillStyle = 'rgba(34, 24, 20, 0.14)';
      ctx.fillRect(cx, cy, 1.3, 3.0);
    }
    ctx.restore();

    // Plush, symmetrical muted rose-mauve lips with pronounced cupid's bow & soft glossy highlight
    const upperLipGrad = ctx.createLinearGradient(0, lipY - 21, 0, lipY + 2);
    upperLipGrad.addColorStop(0, '#9a5d58');
    upperLipGrad.addColorStop(0.65, '#8f514d');
    upperLipGrad.addColorStop(1, '#723d3b');
    ctx.fillStyle = upperLipGrad;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - 61, lipY);
    ctx.quadraticCurveTo(w * 0.5 - 28, lipY - 21, w * 0.5 - 11, lipY - 17);
    ctx.quadraticCurveTo(w * 0.5, lipY - 12, w * 0.5 + 11, lipY - 17);
    ctx.quadraticCurveTo(w * 0.5 + 28, lipY - 21, w * 0.5 + 61, lipY);
    ctx.quadraticCurveTo(w * 0.5, lipY + 4, w * 0.5 - 61, lipY);
    ctx.closePath();
    ctx.fill();

    const lowerLipGrad = ctx.createLinearGradient(0, lipY, 0, lipY + 35);
    lowerLipGrad.addColorStop(0, '#9e625e');
    lowerLipGrad.addColorStop(0.45, '#be7e7a');
    lowerLipGrad.addColorStop(0.82, '#a36562');
    lowerLipGrad.addColorStop(1, '#844e4a');
    ctx.fillStyle = lowerLipGrad;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - 57, lipY);
    ctx.quadraticCurveTo(w * 0.5, lipY + 36, w * 0.5 + 57, lipY);
    ctx.quadraticCurveTo(w * 0.5, lipY + 3.2, w * 0.5 - 57, lipY);
    ctx.closePath();
    ctx.fill();

    // Subtle soft lower-lip pillow sheen
    const lipSheen = ctx.createRadialGradient(w * 0.5, lipY + 13, 3, w * 0.5, lipY + 13, 28);
    lipSheen.addColorStop(0, 'rgba(255, 224, 220, 0.2)');
    lipSheen.addColorStop(1, 'rgba(255, 224, 220, 0)');
    ctx.fillStyle = lipSheen;
    ctx.beginPath();
    ctx.ellipse(w * 0.5, lipY + 13, 28, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(48, 22, 20, 0.68)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - 61, lipY);
    ctx.quadraticCurveTo(w * 0.5, lipY + 3.6, w * 0.5 + 61, lipY);
    ctx.stroke();

    [-1, 1].forEach((side) => {
      ctx.fillStyle = 'rgba(56, 28, 24, 0.24)';
      ctx.beginPath();
      ctx.ellipse(w * 0.5 + side * 61, lipY + 1, 5.8, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
    });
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
