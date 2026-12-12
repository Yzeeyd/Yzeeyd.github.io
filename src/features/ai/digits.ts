/**
 * MNIST-style preprocessing for a hand-drawn digit.
 *
 * MNIST digits were size-normalised to fit a 20×20 box (preserving aspect
 * ratio) and then centred in a 28×28 image by their centre of mass. Doing the
 * same here is what makes a model trained on MNIST work on browser drawings.
 *
 * Input: ink intensities in [0, 1] (1 = stroke), row-major, width × height.
 * Output: Float32Array(784) in [0, 1], or null when nothing was drawn.
 */
export function preprocessDigit(ink: Float32Array, width: number, height: number, threshold = 0.1): Float32Array | null {
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (ink[y * width + x]! > threshold) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;

  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  const scale = 20 / Math.max(bw, bh);
  const tw = Math.max(1, Math.round(bw * scale));
  const th = Math.max(1, Math.round(bh * scale));

  // Area-average resample of the bounding box into tw × th.
  const small = new Float32Array(tw * th);
  for (let ty = 0; ty < th; ty++) {
    const sy0 = minY + (ty * bh) / th;
    const sy1 = minY + ((ty + 1) * bh) / th;
    for (let tx = 0; tx < tw; tx++) {
      const sx0 = minX + (tx * bw) / tw;
      const sx1 = minX + ((tx + 1) * bw) / tw;
      let sum = 0;
      let area = 0;
      for (let sy = Math.floor(sy0); sy < Math.ceil(sy1); sy++) {
        const wy = Math.min(sy + 1, sy1) - Math.max(sy, sy0);
        if (wy <= 0) continue;
        for (let sx = Math.floor(sx0); sx < Math.ceil(sx1); sx++) {
          const wx = Math.min(sx + 1, sx1) - Math.max(sx, sx0);
          if (wx <= 0) continue;
          sum += ink[sy * width + sx]! * wx * wy;
          area += wx * wy;
        }
      }
      small[ty * tw + tx] = area > 0 ? sum / area : 0;
    }
  }

  // Centre of mass of the resampled digit.
  let mass = 0;
  let cx = 0;
  let cy = 0;
  for (let y = 0; y < th; y++) {
    for (let x = 0; x < tw; x++) {
      const v = small[y * tw + x]!;
      mass += v;
      cx += v * (x + 0.5);
      cy += v * (y + 0.5);
    }
  }
  cx = mass > 0 ? cx / mass : tw / 2;
  cy = mass > 0 ? cy / mass : th / 2;

  const offX = clampInt(Math.round(14 - cx), 0, 28 - tw);
  const offY = clampInt(Math.round(14 - cy), 0, 28 - th);
  const out = new Float32Array(784);
  for (let y = 0; y < th; y++) {
    for (let x = 0; x < tw; x++) {
      out[(y + offY) * 28 + (x + offX)] = Math.min(1, small[y * tw + x]!);
    }
  }
  return out;
}

function clampInt(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

/** Red channel of RGBA canvas pixels → ink map (white strokes on black). */
export function rgbaToInk(rgba: Uint8ClampedArray, invert = false): Float32Array {
  const out = new Float32Array(rgba.length / 4);
  for (let i = 0; i < out.length; i++) {
    const v = rgba[i * 4]! / 255;
    out[i] = invert ? 1 - v : v;
  }
  return out;
}
