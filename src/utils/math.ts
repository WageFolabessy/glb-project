export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

export function shadeHexColor(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = clamp(((num >> 16) & 255) + amount, 0, 255);
  const g = clamp(((num >> 8) & 255) + amount, 0, 255);
  const b = clamp((num & 255) + amount, 0, 255);
  return `rgb(${r}, ${g}, ${b})`;
}

export interface BmiMetrics {
  heightM: number;
  bmi: number;
  category: 'Ramping' | 'Ideal' | 'Berisi' | 'Padat';
  formattedBmi: string;
}

export function calculateBmiMetrics(heightCm: number, weightKg: number): BmiMetrics {
  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);
  let category: BmiMetrics['category'] = 'Ideal';
  if (bmi < 18.5) category = 'Ramping';
  else if (bmi >= 25 && bmi < 30) category = 'Berisi';
  else if (bmi >= 30) category = 'Padat';

  return {
    heightM,
    bmi,
    category,
    formattedBmi: `${bmi.toFixed(1)} (${category})`,
  };
}

export interface BodyProportions {
  hRatio: number;
  heightM: number;
  bmi: number;
  wFactor: number;
  headSlimFactor: number;
}

export function computeBodyProportions(heightCm: number, weightKg: number): BodyProportions {
  const hRatio = heightCm / 172;
  const heightM = heightCm / 100;
  const bmi = weightKg / (heightM * heightM);
  const wFactor = clamp(Math.sqrt(bmi / 16.9), 0.84, 1.34);
  const headSlimFactor = clamp(1.0 + (wFactor - 1.0) * 0.45, 0.9, 1.18);
  return { hRatio, heightM, bmi, wFactor, headSlimFactor };
}

export interface ImageFileValidationResult {
  valid: boolean;
  error?: string;
}

const ALLOWED_IMAGE_MIME = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

export function validateImageFile(
  file: Pick<File, 'type' | 'size'> | null | undefined
): ImageFileValidationResult {
  if (!file || !ALLOWED_IMAGE_MIME.has(file.type)) {
    return { valid: false, error: 'Format foto harus PNG, JPG, atau WEBP.' };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { valid: false, error: 'Ukuran foto maksimal 10 MB.' };
  }
  return { valid: true };
}
