import { canny, gaussianKernel, histogram, otsuThreshold, runOperation, sobel, toGray, type GrayImage } from './cv';

function img(w: number, h: number, f: (x: number, y: number) => number): GrayImage {
  const data = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[y * w + x] = f(x, y);
  return { data, width: w, height: h };
}

describe('classical CV operations', () => {
  it('gaussian kernel is normalised and symmetric', () => {
    const k = gaussianKernel(1.5);
    expect(k.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    expect(k[0]).toBeCloseTo(k[k.length - 1]!, 6);
  });

  it('BT.601 grayscale', () => {
    const g = toGray(new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255]), 2, 1);
    expect(g.data[0]).toBeCloseTo(76.245, 2);
    expect(g.data[1]).toBeCloseTo(149.685, 2);
  });

  it('Otsu separates a bimodal histogram between the modes', () => {
    const im = img(20, 10, (x) => (x < 10 ? 40 : 200));
    const t = otsuThreshold(histogram(im));
    expect(t).toBeGreaterThanOrEqual(40);
    expect(t).toBeLessThan(200);
  });

  it('Sobel responds at a vertical edge and not in flat areas', () => {
    const im = img(10, 10, (x) => (x < 5 ? 0 : 255));
    const { magnitude } = sobel(im);
    expect(magnitude[5 * 10 + 1]).toBe(0);
    expect(magnitude[5 * 10 + 5]!).toBeGreaterThan(500);
  });

  it('Canny finds the outline of a square, not its interior', () => {
    const im = img(40, 40, (x, y) => (x >= 10 && x < 30 && y >= 10 && y < 30 ? 255 : 0));
    const e = canny(im, 1, 0.1, 0.3);
    expect(e.data[20 * 40 + 20]).toBe(0); // centre
    expect(e.data[2 * 40 + 2]).toBe(0); // background
    let edges = 0;
    for (let y = 0; y < 40; y++) for (let x = 0; x < 40; x++) if (e.data[y * 40 + x] === 255) edges++;
    expect(edges).toBeGreaterThan(40);
    expect(edges).toBeLessThan(200);
  });

  it('runOperation returns RGBA of the same size and an Otsu value for threshold', () => {
    const rgba = new Uint8ClampedArray(4 * 4 * 4).fill(128);
    const r = runOperation('threshold', rgba, 4, 4);
    expect(r.rgba).toHaveLength(64);
    expect(r.otsu).not.toBeNull();
  });
});
