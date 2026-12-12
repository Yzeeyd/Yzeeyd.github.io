export interface ImageModelConfig {
  /** Square input size expected by the model, e.g. 224. */
  inputSize: number;
  /** Per-channel mean/std applied after dividing by `scale`. */
  mean: [number, number, number];
  std: [number, number, number];
  scale: number;
  layout: 'NCHW' | 'NHWC';
  inputName?: string;
  outputName?: string;
  topK: number;
}

export const DEFAULT_IMAGE_CONFIG: ImageModelConfig = {
  inputSize: 224,
  mean: [0.485, 0.456, 0.406],
  std: [0.229, 0.224, 0.225],
  scale: 255,
  layout: 'NCHW',
  topK: 5,
};

function triple(v: unknown, fallback: [number, number, number]): [number, number, number] {
  return Array.isArray(v) && v.length === 3 && v.every((x) => typeof x === 'number' && Number.isFinite(x)) ? (v as [number, number, number]) : fallback;
}

/** Validate the free-form JSON `config` column into a safe, typed config. */
export function parseImageConfig(raw: unknown): ImageModelConfig {
  const c = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const size = Number(c.inputSize);
  return {
    inputSize: Number.isInteger(size) && size >= 8 && size <= 1024 ? size : DEFAULT_IMAGE_CONFIG.inputSize,
    mean: triple(c.mean, DEFAULT_IMAGE_CONFIG.mean),
    std: triple(c.std, DEFAULT_IMAGE_CONFIG.std).map((s) => (s === 0 ? 1 : s)) as [number, number, number],
    scale: typeof c.scale === 'number' && c.scale > 0 ? c.scale : DEFAULT_IMAGE_CONFIG.scale,
    layout: typeof c.layout === 'string' && c.layout.toUpperCase() === 'NHWC' ? 'NHWC' : 'NCHW',
    inputName: typeof c.inputName === 'string' ? c.inputName : undefined,
    outputName: typeof c.outputName === 'string' ? c.outputName : undefined,
    topK: Number.isInteger(c.topK) && (c.topK as number) > 0 && (c.topK as number) <= 20 ? (c.topK as number) : DEFAULT_IMAGE_CONFIG.topK,
  };
}

/** RGBA pixels (size × size) → normalised float tensor data. */
export function rgbaToTensorData(rgba: Uint8ClampedArray, size: number, cfg: ImageModelConfig): Float32Array {
  const n = size * size;
  const out = new Float32Array(3 * n);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) {
      const v = (rgba[i * 4 + c]! / cfg.scale - cfg.mean[c]!) / cfg.std[c]!;
      if (cfg.layout === 'NCHW') out[c * n + i] = v;
      else out[i * 3 + c] = v;
    }
  }
  return out;
}
