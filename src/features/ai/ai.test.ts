import { preprocessDigit, rgbaToInk } from './digits';
import { isProbabilityVector, softmax, topK } from './onnx';
import { demoAvailability, getRunner, isAllowedEmbed } from './registry';
import { parseImageConfig, rgbaToTensorData } from './imagePreprocess';
import type { AiDemo } from '@/types/content';

describe('digit preprocessing', () => {
  it('returns null for an empty canvas', () => {
    expect(preprocessDigit(new Float32Array(100 * 100), 100, 100)).toBeNull();
  });

  it('fits the stroke into 20px and centres it by mass in 28×28', () => {
    const w = 100;
    const ink = new Float32Array(w * w);
    // A vertical bar drawn in the top-left corner.
    for (let y = 5; y < 45; y++) for (let x = 5; x < 12; x++) ink[y * w + x] = 1;
    const out = preprocessDigit(ink, w, w)!;
    expect(out).toHaveLength(784);
    expect(Math.max(...out)).toBeLessThanOrEqual(1);
    let mass = 0;
    let cx = 0;
    let cy = 0;
    let rows = 0;
    for (let y = 0; y < 28; y++) {
      let any = false;
      for (let x = 0; x < 28; x++) {
        const v = out[y * 28 + x]!;
        mass += v;
        cx += v * x;
        cy += v * y;
        if (v > 0.1) any = true;
      }
      if (any) rows++;
    }
    expect(cx / mass).toBeCloseTo(13.5, 0);
    expect(cy / mass).toBeCloseTo(13.5, 0);
    expect(rows).toBeGreaterThanOrEqual(19);
    expect(rows).toBeLessThanOrEqual(21);
  });

  it('converts RGBA to ink (dark on light, inverted)', () => {
    const rgba = new Uint8ClampedArray([0, 0, 0, 255, 255, 255, 255, 255]);
    expect(Array.from(rgbaToInk(rgba, true))).toEqual([1, 0]);
  });
});

describe('prediction helpers', () => {
  it('softmax sums to 1 and preserves order', () => {
    const p = softmax([1, 2, 3]);
    expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6);
    expect(p[2]).toBeGreaterThan(p[1]!);
  });
  it('detects probability vectors', () => {
    expect(isProbabilityVector([0.2, 0.8])).toBe(true);
    expect(isProbabilityVector([2, -1])).toBe(false);
  });
  it('topK returns labelled, sorted predictions', () => {
    const top = topK([0.1, 0.7, 0.2], ['cat', 'dog', 'fox'], 2);
    expect(top.map((t) => t.label)).toEqual(['dog', 'fox']);
  });
});

describe('runner registry', () => {
  const base = { runner: 'digit-recognizer', model_path: null, model_url: null, external_url: null, embed_url: null } as unknown as AiDemo;

  it('reports a missing model instead of faking results', () => {
    expect(demoAvailability(base)).toEqual({ ok: false, reason: 'model-missing' });
    expect(demoAvailability({ ...base, model_url: '/models/mnist-mlp/model.onnx' })).toEqual({ ok: true });
  });
  it('rejects unknown runners and prototype keys', () => {
    expect(getRunner('constructor')).toBeNull();
    expect(demoAvailability({ ...base, runner: 'gpt-magic' })).toEqual({ ok: false, reason: 'unsupported' });
  });
  it('embed allow-list matches hosts and subdomains only', () => {
    const allowed = ['huggingface.co', 'hf.space'];
    expect(isAllowedEmbed('https://user-demo.hf.space/', allowed)).toBe(true);
    expect(isAllowedEmbed('https://huggingface.co/spaces/x', allowed)).toBe(true);
    expect(isAllowedEmbed('https://evilhf.space/', allowed)).toBe(false);
    expect(isAllowedEmbed('https://huggingface.co.evil.com/', allowed)).toBe(false);
    expect(isAllowedEmbed('http://hf.space/', allowed)).toBe(false);
  });
});

describe('image preprocessing', () => {
  it('parses config defensively', () => {
    const cfg = parseImageConfig({ inputSize: 'huge', layout: 'NHWC', mean: [0.5, 0.5, 0.5], std: [0.5, 0.5, 0.5] });
    expect(cfg.layout).toBe('NHWC');
    expect(typeof cfg.inputSize).toBe('number');
  });
  it('accepts the layout in any letter case', () => {
    expect(parseImageConfig({ layout: 'nhwc' }).layout).toBe('NHWC');
    expect(parseImageConfig({ layout: 'nchw' }).layout).toBe('NCHW');
    expect(parseImageConfig({ layout: 42 }).layout).toBe('NCHW');
  });

  it('normalises pixels into an NCHW tensor', () => {
    const rgba = new Uint8ClampedArray([255, 0, 0, 255]);
    const t = rgbaToTensorData(rgba, 1, { ...parseImageConfig({}), mean: [0, 0, 0], std: [1, 1, 1], layout: 'NCHW' });
    expect(Array.from(t)).toEqual([1, 0, 0]);
  });
});
