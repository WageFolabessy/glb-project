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

    const shoeSole = makeCanvasTex(512, 512);
    this.shoeSoleCanvas = shoeSole.canvas;
    this.shoeSoleTexture = shoeSole.texture;

    const shoeSoleBump = makeCanvasTex(512, 512, false, true, true);
    this.shoeSoleBumpCanvas = shoeSoleBump.canvas;
    this.shoeSoleBumpTexture = shoeSoleBump.texture;

    const shoeSoleRough = makeCanvasTex(512, 512, false, true, true);
    this.shoeSoleRoughnessCanvas = shoeSoleRough.canvas;
    this.shoeSoleRoughnessTexture = shoeSoleRough.texture;

    const shoeUpper = makeCanvasTex(512, 512);
    this.shoeUpperCanvas = shoeUpper.canvas;
    this.shoeUpperTexture = shoeUpper.texture;

    const shoeUpperBump = makeCanvasTex(512, 512, false, true, true);
    this.shoeUpperBumpCanvas = shoeUpperBump.canvas;
    this.shoeUpperBumpTexture = shoeUpperBump.texture;

    const shoeUpperRough = makeCanvasTex(512, 512, false, true, true);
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

    let baseHex = '#181a1e';
    let twillColor = 'rgba(218, 224, 232, 0.036)';
    let weftColor = 'rgba(18, 20, 24, 0.065)';
    let stitchColor = 'rgba(116, 118, 126, 0.54)';
    let pocketStitch = 'rgba(146, 140, 130, 0.80)';

    if (state.pantsStyle === 'slate_blue') {
      baseHex = '#37607e';
      twillColor = 'rgba(196, 224, 244, 0.052)';
      weftColor = 'rgba(22, 42, 60, 0.055)';
      stitchColor = 'rgba(218, 178, 108, 0.72)';
      pocketStitch = 'rgba(218, 174, 100, 0.86)';
    } else if (state.pantsStyle === 'ice_blue') {
      baseHex = '#a5b7c6';
      twillColor = 'rgba(255, 255, 255, 0.085)';
      weftColor = 'rgba(78, 96, 114, 0.045)';
      stitchColor = 'rgba(104, 118, 134, 0.58)';
      pocketStitch = 'rgba(128, 110, 88, 0.78)';
    }

    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);

    const twillStep = w / 256;
    ctx.strokeStyle = twillColor;
    ctx.lineWidth = 1.05;
    for (let x = -w; x < w * 2; x += twillStep) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + w, h);
      ctx.stroke();
    }

    ctx.fillStyle = weftColor;
    for (let y = 0; y < h; y += 6) {
      ctx.fillRect(0, y, w, 1);
    }

    const trouserTopY = Math.round(h * 0.2);
    const wbBotY = Math.round(h * 0.228);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, trouserTopY, w, h - trouserTopY);
    ctx.clip();

    if (state.pantsStyle === 'black_faded') {
      [0.375, 0.625].forEach((ux) => {
        ctx.save();
        ctx.translate(w * ux, h * 0.52);
        ctx.scale(0.55, 1.35);
        const fade = ctx.createRadialGradient(0, 0, 14, 0, 0, 185);
        fade.addColorStop(0, 'rgba(148, 152, 160, 0.14)');
        fade.addColorStop(0.55, 'rgba(98, 102, 110, 0.06)');
        fade.addColorStop(1, 'rgba(24, 26, 30, 0)');
        ctx.fillStyle = fade;
        ctx.fillRect(-200, -220, 400, 440);
        ctx.restore();
      });
    } else if (state.pantsStyle === 'ice_blue') {
      [0.375, 0.625].forEach((ux) => {
        ctx.save();
        ctx.translate(w * ux, h * 0.54);
        ctx.scale(0.55, 1.35);
        const fade = ctx.createRadialGradient(0, 0, 16, 0, 0, 195);
        fade.addColorStop(0, 'rgba(238, 246, 252, 0.18)');
        fade.addColorStop(1, 'rgba(165, 183, 198, 0)');
        ctx.fillStyle = fade;
        ctx.fillRect(-210, -230, 420, 460);
        ctx.restore();
      });
    }

    ctx.strokeStyle = stitchColor;
    ctx.setLineDash([7, 5]);
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(w * 0.25, wbBotY);
    ctx.lineTo(w * 0.25, h);
    ctx.moveTo(w * 0.75, wbBotY);
    ctx.lineTo(w * 0.75, h);
    ctx.stroke();

    ctx.setLineDash([]);
    const wbShadow = ctx.createLinearGradient(0, wbBotY - 1, 0, wbBotY + 8);
    wbShadow.addColorStop(0, 'rgba(0, 0, 0, 0.22)');
    wbShadow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = wbShadow;
    ctx.fillRect(0, wbBotY - 1, w, 9);

    ctx.strokeStyle = pocketStitch;
    ctx.setLineDash([8, 5]);
    ctx.lineWidth = 2.0;
    [trouserTopY + 5, wbBotY - 3].forEach((sy) => {
      ctx.beginPath();
      ctx.moveTo(0, sy);
      ctx.lineTo(w, sy);
      ctx.stroke();
    });

    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.30)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(w * 0.5, wbBotY);
    ctx.lineTo(w * 0.5, h * 0.314);
    ctx.stroke();

    ctx.strokeStyle = pocketStitch;
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(w * 0.52, wbBotY + 2);
    ctx.lineTo(w * 0.52, h * 0.296);
    ctx.quadraticCurveTo(w * 0.52, h * 0.312, w * 0.5, h * 0.314);
    ctx.stroke();

    [-1, 1].forEach((side) => {
      const startU = side < 0 ? 0.258 : 0.742;
      const endU = side < 0 ? 0.398 : 0.602;
      const ctrlU = side < 0 ? 0.355 : 0.645;
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.30)';
      ctx.lineWidth = 2.8;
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

    ctx.strokeStyle = pocketStitch;
    ctx.setLineDash([5, 3]);
    ctx.lineWidth = 1.7;
    ctx.strokeRect(w * 0.304, wbBotY + 10, w * 0.052, h * 0.026);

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

    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(1.5, wbBotY);
    ctx.lineTo(1.5, h * 0.324);
    ctx.moveTo(w - 1.5, wbBotY);
    ctx.lineTo(w - 1.5, h * 0.324);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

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
    pFade.addColorStop(0, 'rgba(255, 255, 255, 0.025)');
    pFade.addColorStop(
      1,
      state.pantsStyle === 'ice_blue' ? 'rgba(0, 0, 0, 0.020)' : 'rgba(0, 0, 0, 0.035)'
    );
    ctx.fillStyle = pFade;
    ctx.fillRect(0, 0, w, trouserTopY - 8);

    const mouthShadow = ctx.createLinearGradient(0, pTop - 2, 0, pTop + 16);
    mouthShadow.addColorStop(0, 'rgba(0, 0, 0, 0.34)');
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
  }

  redrawShoeTextures(state: AvatarState): void {
    const isBlack = state.shoeStyle === 'black_chuck';

    // 1. Chuck 70 Glossy Vulcanized Midsole + Foxing Pinstripe + Diamond Toe Bumper + Rubber Toe Cap
    const sctx = this.shoeSoleCanvas.getContext('2d');
    const sbctx = this.shoeSoleBumpCanvas.getContext('2d');
    const srctx = this.shoeSoleRoughnessCanvas.getContext('2d');
    if (sctx) {
      const sw = this.shoeSoleCanvas.width;
      const sh = this.shoeSoleCanvas.height;
      const creamHex = isBlack ? '#f1efe7' : '#f4eedf';
      sctx.fillStyle = creamHex;
      sctx.fillRect(0, 0, sw, sh);

      if (sbctx) {
        sbctx.fillStyle = '#808080';
        sbctx.fillRect(0, 0, sw, sh);
      }
      if (srctx) {
        // Glossy varnished egret Chuck 70 foxing & toe cap (~0.24 -> rgb 62)
        srctx.fillStyle = 'rgb(62, 62, 62)';
        srctx.fillRect(0, 0, sw, sh);
      }

      // Upper half (y < sh * 0.5): smooth glossy cream rubber toe cap with subtle edge seam
      const wallTopY = Math.round(sh * 0.5);
      const toeCapGrad = sctx.createLinearGradient(0, 0, 0, wallTopY);
      toeCapGrad.addColorStop(0, isBlack ? '#f5f3ec' : '#f7f2e5');
      toeCapGrad.addColorStop(0.85, creamHex);
      toeCapGrad.addColorStop(1, '#ded7c7');
      sctx.fillStyle = toeCapGrad;
      sctx.fillRect(0, 0, sw, wallTopY);

      // Lower half (y >= sh * 0.5): midsole foxing wall (visible vertical sidewall sits at y in [0.66*sh, 0.83*sh])
      const stripeY = Math.round(sh * 0.705);
      // Crisp signature Chuck 70 black foxing pinstripe right on the visible midsole band
      sctx.fillStyle = 'rgba(20, 20, 24, 0.94)';
      sctx.fillRect(0, stripeY, sw, 9);
      // Subtle lower hairline pin-stripe & molded upper foxing lip
      sctx.fillStyle = 'rgba(30, 28, 26, 0.42)';
      sctx.fillRect(0, stripeY + 15, sw, 3);
      sctx.fillStyle = 'rgba(92, 84, 72, 0.2)';
      sctx.fillRect(0, Math.round(sh * 0.665), sw, 4);
      // Lower outsole shadow line
      sctx.fillStyle = 'rgba(38, 35, 30, 0.26)';
      sctx.fillRect(0, Math.round(sh * 0.84), sw, 7);

      if (sbctx) {
        sbctx.fillStyle = '#a8a8a8';
        sbctx.fillRect(0, Math.round(sh * 0.665), sw, 6);
        sbctx.fillStyle = '#525252';
        sbctx.fillRect(0, stripeY, sw, 9);
      }

      // Front rubber toe bumper diamond knurling (u in [0.30, 0.70], visible bumper band y in [0.62*sh, 0.94*sh])
      const kbStart = Math.round(sw * 0.3);
      const kbEnd = Math.round(sw * 0.7);
      sctx.strokeStyle = 'rgba(116, 108, 94, 0.24)';
      sctx.lineWidth = 1.2;
      if (sbctx) {
        sbctx.strokeStyle = 'rgba(220, 220, 220, 0.85)';
        sbctx.lineWidth = 2.0;
      }
      if (srctx) {
        // Slightly more textured matte rubber on diamond toe bumper (~0.48 -> rgb 122)
        srctx.fillStyle = 'rgb(122, 122, 122)';
        srctx.fillRect(kbStart, stripeY + 12, kbEnd - kbStart, sh - stripeY - 22);
      }
      for (let x = kbStart; x <= kbEnd; x += 8) {
        sctx.beginPath();
        sctx.moveTo(x, stripeY + 13);
        sctx.lineTo(x + 14, sh - 16);
        sctx.moveTo(x + 14, stripeY + 13);
        sctx.lineTo(x, sh - 16);
        sctx.stroke();

        if (sbctx) {
          sbctx.beginPath();
          sbctx.moveTo(x, stripeY + 13);
          sbctx.lineTo(x + 14, sh - 16);
          sbctx.moveTo(x + 14, stripeY + 13);
          sbctx.lineTo(x, sh - 16);
          sbctx.stroke();
        }
      }

      // Vintage Chuck 70 black heel license plate wrapping cleanly across u=0 / u=1 (center rear heel)
      const plateH = Math.round(sh * 0.14);
      const plateY = stripeY + 6;
      sctx.fillStyle = '#151518';
      sctx.fillRect(0, plateY, 26, plateH);
      sctx.fillRect(sw - 26, plateY, 26, plateH);
      sctx.fillStyle = '#f4efe2';
      sctx.fillRect(4, plateY + 14, 16, 4);
      sctx.fillRect(4, plateY + 25, 13, 3);
      sctx.fillRect(4, plateY + 35, 15, 3);
      sctx.fillRect(sw - 20, plateY + 14, 16, 4);
      sctx.fillRect(sw - 17, plateY + 25, 13, 3);
      sctx.fillRect(sw - 19, plateY + 35, 15, 3);

      if (sbctx) {
        sbctx.fillStyle = '#c8c8c8';
        sbctx.fillRect(0, plateY, 26, plateH);
        sbctx.fillRect(sw - 26, plateY, 26, plateH);
      }
      if (srctx) {
        srctx.fillStyle = 'rgb(96, 96, 96)';
        srctx.fillRect(0, plateY, 26, plateH);
        srctx.fillRect(sw - 26, plateY, 26, plateH);
      }

      this.shoeSoleTexture.needsUpdate = true;
      this.shoeSoleBumpTexture.needsUpdate = true;
      this.shoeSoleRoughnessTexture.needsUpdate = true;
    }

    // 2. Heavyweight 12oz Duck Canvas Upper + Contrast Double Stitching + Heel Stay + Ankle Patch
    const uctx = this.shoeUpperCanvas.getContext('2d');
    const ubctx = this.shoeUpperBumpCanvas.getContext('2d');
    const urctx = this.shoeUpperRoughnessCanvas.getContext('2d');
    if (uctx) {
      const uw = this.shoeUpperCanvas.width;
      const uh = this.shoeUpperCanvas.height;
      // Rich dark espresso Chuck 70 brown canvas or deep classic black canvas
      const baseCanvasHex = isBlack ? '#17191d' : '#43281b';
      uctx.fillStyle = baseCanvasHex;
      uctx.fillRect(0, 0, uw, uh);

      if (ubctx) {
        ubctx.fillStyle = '#787878';
        ubctx.fillRect(0, 0, uw, uh);
      }
      if (urctx) {
        // Heavy matte duck canvas (~0.88 -> rgb 224)
        urctx.fillStyle = 'rgb(224, 224, 224)';
        urctx.fillRect(0, 0, uw, uh);
      }

      // Woven canvas basket-weave texture across albedo + bump + roughness
      for (let y = 0; y < uh; y += 4) {
        uctx.fillStyle =
          y % 8 === 0
            ? isBlack
              ? 'rgba(255,255,255,0.032)'
              : 'rgba(255,236,216,0.042)'
            : 'rgba(0,0,0,0.06)';
        uctx.fillRect(0, y, uw, 2);

        if (ubctx) {
          ubctx.fillStyle = y % 8 === 0 ? 'rgba(182,182,182,0.55)' : 'rgba(84,84,84,0.45)';
          ubctx.fillRect(0, y, uw, 2);
        }
      }
      for (let x = 0; x < uw; x += 4) {
        uctx.fillStyle =
          x % 8 === 0
            ? isBlack
              ? 'rgba(255,255,255,0.024)'
              : 'rgba(255,238,220,0.032)'
            : 'rgba(0,0,0,0.05)';
        uctx.fillRect(x, 0, 2, uh);

        if (ubctx) {
          ubctx.fillStyle = x % 8 === 0 ? 'rgba(176,176,176,0.45)' : 'rgba(92,92,92,0.38)';
          ubctx.fillRect(x, 0, 2, uh);
        }
      }

      // Subtle heel stay reinforcement tape along rear seam (u=0 and u=1)
      uctx.fillStyle = isBlack ? 'rgba(10, 11, 13, 0.34)' : 'rgba(30, 17, 10, 0.34)';
      uctx.fillRect(0, 0, uw * 0.045, uh);
      uctx.fillRect(uw * 0.955, 0, uw * 0.045, uh);

      // Iconic Chuck 70 fine contrast white double-stitching (collar, heel stay, winged quarter-panel arcs)
      const drawStitchPaths = (targetCtx: CanvasRenderingContext2D, stroke: string, width: number) => {
        targetCtx.save();
        targetCtx.strokeStyle = stroke;
        targetCtx.setLineDash([4, 3]);
        targetCtx.lineWidth = width;
        targetCtx.beginPath();
        // Top collar double seam
        targetCtx.moveTo(0, uh * 0.14);
        targetCtx.lineTo(uw, uh * 0.14);
        targetCtx.moveTo(0, uh * 0.165);
        targetCtx.lineTo(uw, uh * 0.165);
        // Rear heel stay seam
        targetCtx.moveTo(uw * 0.045, uh * 0.14);
        targetCtx.lineTo(uw * 0.045, uh * 0.96);
        targetCtx.moveTo(uw * 0.955, uh * 0.14);
        targetCtx.lineTo(uw * 0.955, uh * 0.96);
        // Side curved Chuck 70 quarter stitching (crisp narrow double row)
        [0, 5].forEach((off) => {
          targetCtx.moveTo(uw * 0.18 + off, uh * 0.94);
          targetCtx.quadraticCurveTo(uw * 0.22 + off, uh * 0.65, uw * 0.31 + off * 0.5, uh * 0.48);
          targetCtx.moveTo(uw * 0.82 - off, uh * 0.94);
          targetCtx.quadraticCurveTo(uw * 0.78 - off, uh * 0.65, uw * 0.69 - off * 0.5, uh * 0.48);
        });
        targetCtx.stroke();
        targetCtx.setLineDash([]);
        targetCtx.restore();
      };

      drawStitchPaths(uctx, 'rgba(242, 236, 224, 0.62)', 1.35);
      if (ubctx) drawStitchPaths(ubctx, 'rgba(225, 225, 225, 0.82)', 1.8);
      if (urctx) drawStitchPaths(urctx, 'rgb(198, 198, 198)', 1.6);

      // Subtle classic circular medial ankle star-patch emblem on side quarter
      [0.21, 0.79].forEach((ux) => {
        const cx = uw * ux;
        const cy = uh * 0.34;
        uctx.save();
        uctx.fillStyle = '#ece6d8';
        uctx.beginPath();
        uctx.arc(cx, cy, 22, 0, Math.PI * 2);
        uctx.fill();
        uctx.strokeStyle = '#1e3a5f';
        uctx.lineWidth = 2.2;
        uctx.beginPath();
        uctx.arc(cx, cy, 17, 0, Math.PI * 2);
        uctx.stroke();
        uctx.fillStyle = '#1e3a5f';
        uctx.beginPath();
        for (let p = 0; p < 10; p++) {
          const r = p % 2 === 0 ? 9.5 : 4.2;
          const ang = -Math.PI / 2 + (p * Math.PI) / 5;
          const px = cx + Math.cos(ang) * r;
          const py = cy + Math.sin(ang) * r;
          if (p === 0) uctx.moveTo(px, py);
          else uctx.lineTo(px, py);
        }
        uctx.closePath();
        uctx.fill();
        uctx.restore();

        if (ubctx) {
          ubctx.fillStyle = '#b4b4b4';
          ubctx.beginPath();
          ubctx.arc(cx, cy, 22, 0, Math.PI * 2);
          ubctx.fill();
        }
        if (urctx) {
          urctx.fillStyle = 'rgb(168, 168, 168)';
          urctx.beginPath();
          urctx.arc(cx, cy, 22, 0, Math.PI * 2);
          urctx.fill();
        }
      });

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
