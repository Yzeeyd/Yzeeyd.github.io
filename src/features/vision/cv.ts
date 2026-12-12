/**
 * Classical computer-vision operations implemented from scratch on typed
 * arrays. Deterministic, dependency-free and unit-tested
 * (src/features/vision/cv.test.ts). Grayscale images are Float32Array with
 * values in [0, 255], row-major.
 */

export interface GrayImage {
  data: Float32Array;
  width: number;
  height: number;
}

/** ITU-R BT.601 luma. */
export function toGray(rgba: Uint8ClampedArray, width: number, height: number): GrayImage {
  const data = new Float32Array(width * height);
  for (let i = 0; i < data.length; i++) {
    data[i] = 0.299 * rgba[i * 4]! + 0.587 * rgba[i * 4 + 1]! + 0.114 * rgba[i * 4 + 2]!;
  }
  return { data, width, height };
}

export function grayToRgba(img: GrayImage): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(img.width * img.height * 4);
  for (let i = 0; i < img.data.length; i++) {
    const v = img.data[i]!;
    out[i * 4] = v;
    out[i * 4 + 1] = v;
    out[i * 4 + 2] = v;
    out[i * 4 + 3] = 255;
  }
  return out;
}

/** Normalised 1-D Gaussian kernel with radius ceil(3σ). */
export function gaussianKernel(sigma: number): Float32Array {
  const s = Math.max(0.1, sigma);
  const radius = Math.max(1, Math.ceil(3 * s));
  const k = new Float32Array(radius * 2 + 1);
  let sum = 0;
  for (let i = -radius; i <= radius; i++) {
    const v = Math.exp(-(i * i) / (2 * s * s));
    k[i + radius] = v;
    sum += v;
  }
  for (let i = 0; i < k.length; i++) k[i]! /= sum;
  return k;
}

/** Separable convolution with clamp-to-edge borders. */
export function convolveSeparable(img: GrayImage, kernel: Float32Array): GrayImage {
  const { width: w, height: h } = img;
  const r = (kernel.length - 1) / 2;
  const tmp = new Float32Array(w * h);
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let k = -r; k <= r; k++) {
        const xx = Math.min(w - 1, Math.max(0, x + k));
        acc += img.data[y * w + xx]! * kernel[k + r]!;
      }
      tmp[y * w + x] = acc;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let acc = 0;
      for (let k = -r; k <= r; k++) {
        const yy = Math.min(h - 1, Math.max(0, y + k));
        acc += tmp[yy * w + x]! * kernel[k + r]!;
      }
      out[y * w + x] = acc;
    }
  }
  return { data: out, width: w, height: h };
}

export function gaussianBlur(img: GrayImage, sigma: number): GrayImage {
  return convolveSeparable(img, gaussianKernel(sigma));
}

export interface Gradient {
  magnitude: Float32Array;
  direction: Float32Array;
  max: number;
}

/** Sobel gradients (3×3), clamp-to-edge. */
export function sobel(img: GrayImage): Gradient {
  const { width: w, height: h, data } = img;
  const magnitude = new Float32Array(w * h);
  const direction = new Float32Array(w * h);
  let max = 0;
  const at = (x: number, y: number) => data[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))]!;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const gx = -at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1) + at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1);
      const gy = -at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1) + at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1);
      const m = Math.hypot(gx, gy);
      magnitude[y * w + x] = m;
      direction[y * w + x] = Math.atan2(gy, gx);
      if (m > max) max = m;
    }
  }
  return { magnitude, direction, max };
}

export function sobelImage(img: GrayImage): GrayImage {
  const g = sobel(img);
  const scale = g.max > 0 ? 255 / g.max : 0;
  return { data: g.magnitude.map((v) => v * scale), width: img.width, height: img.height };
}

/**
 * Canny edge detector: Gaussian blur → Sobel → non-maximum suppression →
 * double threshold → hysteresis. Thresholds are fractions of the max
 * gradient magnitude.
 */
export function canny(img: GrayImage, sigma = 1.4, low = 0.1, high = 0.25): GrayImage {
  const { width: w, height: h } = img;
  const blurred = gaussianBlur(img, sigma);
  const { magnitude, direction, max } = sobel(blurred);
  const nms = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      let angle = (direction[i]! * 180) / Math.PI;
      if (angle < 0) angle += 180;
      let n1: number;
      let n2: number;
      if (angle < 22.5 || angle >= 157.5) {
        n1 = magnitude[i - 1]!;
        n2 = magnitude[i + 1]!;
      } else if (angle < 67.5) {
        n1 = magnitude[i - w + 1]!;
        n2 = magnitude[i + w - 1]!;
      } else if (angle < 112.5) {
        n1 = magnitude[i - w]!;
        n2 = magnitude[i + w]!;
      } else {
        n1 = magnitude[i - w - 1]!;
        n2 = magnitude[i + w + 1]!;
      }
      const m = magnitude[i]!;
      nms[i] = m >= n1 && m >= n2 ? m : 0;
    }
  }
  const hi = high * max;
  const lo = low * max;
  const out = new Float32Array(w * h);
  const stack: number[] = [];
  for (let i = 0; i < nms.length; i++) {
    if (nms[i]! >= hi && out[i] === 0) {
      out[i] = 255;
      stack.push(i);
      while (stack.length) {
        const j = stack.pop()!;
        const jx = j % w;
        const jy = (j - jx) / w;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = jx + dx;
            const ny = jy + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const k = ny * w + nx;
            if (out[k] === 0 && nms[k]! >= lo) {
              out[k] = 255;
              stack.push(k);
            }
          }
        }
      }
    }
  }
  return { data: out, width: w, height: h };
}

export function histogram(img: GrayImage): Uint32Array {
  const hist = new Uint32Array(256);
  for (let i = 0; i < img.data.length; i++) hist[Math.min(255, Math.max(0, Math.round(img.data[i]!)))]!++;
  return hist;
}

/** Otsu's method: threshold maximising between-class variance. */
export function otsuThreshold(hist: Uint32Array): number {
  let total = 0;
  let sumAll = 0;
  for (let t = 0; t < 256; t++) {
    total += hist[t]!;
    sumAll += t * hist[t]!;
  }
  let sumB = 0;
  let wB = 0;
  let best = 0;
  let bestVar = -1;
  for (let t = 0; t < 256; t++) {
    wB += hist[t]!;
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * hist[t]!;
    const mB = sumB / wB;
    const mF = (sumAll - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > bestVar) {
      bestVar = between;
      best = t;
    }
  }
  return best;
}

export function threshold(img: GrayImage, t: number): GrayImage {
  return { data: img.data.map((v) => (v > t ? 255 : 0)), width: img.width, height: img.height };
}

/** 3×3 sharpen kernel applied per RGB channel. */
export function sharpen(rgba: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(rgba.length);
  const at = (x: number, y: number, c: number) => rgba[(Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))) * 4 + c]!;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      for (let c = 0; c < 3; c++) {
        out[i + c] = 5 * at(x, y, c) - at(x - 1, y, c) - at(x + 1, y, c) - at(x, y - 1, c) - at(x, y + 1, c);
      }
      out[i + 3] = rgba[i + 3]!;
    }
  }
  return out;
}

export function invert(rgba: Uint8ClampedArray): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(rgba.length);
  for (let i = 0; i < rgba.length; i += 4) {
    out[i] = 255 - rgba[i]!;
    out[i + 1] = 255 - rgba[i + 1]!;
    out[i + 2] = 255 - rgba[i + 2]!;
    out[i + 3] = rgba[i + 3]!;
  }
  return out;
}

export type CvOperation = 'original' | 'grayscale' | 'blur' | 'sobel' | 'canny' | 'threshold' | 'sharpen' | 'invert';

export interface CvResult {
  rgba: Uint8ClampedArray<ArrayBuffer>;
  histogram: Uint32Array;
  otsu: number | null;
}

/** Run one operation on RGBA pixels. */
export function runOperation(op: CvOperation, rgba: Uint8ClampedArray, w: number, h: number, sigma = 2): CvResult {
  const gray = toGray(rgba, w, h);
  const hist = histogram(gray);
  switch (op) {
    case 'original':
      return { rgba: new Uint8ClampedArray(rgba), histogram: hist, otsu: null };
    case 'grayscale':
      return { rgba: grayToRgba(gray), histogram: hist, otsu: null };
    case 'blur':
      return { rgba: grayToRgba(gaussianBlur(gray, sigma)), histogram: hist, otsu: null };
    case 'sobel':
      return { rgba: grayToRgba(sobelImage(gaussianBlur(gray, 1))), histogram: hist, otsu: null };
    case 'canny':
      return { rgba: grayToRgba(canny(gray, Math.max(0.6, sigma * 0.7))), histogram: hist, otsu: null };
    case 'threshold': {
      const t = otsuThreshold(hist);
      return { rgba: grayToRgba(threshold(gray, t)), histogram: hist, otsu: t };
    }
    case 'sharpen':
      return { rgba: sharpen(rgba, w, h), histogram: hist, otsu: null };
    case 'invert':
      return { rgba: invert(rgba), histogram: hist, otsu: null };
  }
}
