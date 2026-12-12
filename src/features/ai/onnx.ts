import type * as Ort from 'onnxruntime-web';

type OrtModule = typeof Ort;
let ortPromise: Promise<OrtModule> | null = null;
const sessions = new Map<string, Promise<Ort.InferenceSession>>();

/**
 * Lazily load ONNX Runtime Web (WebAssembly backend). The ~15 MB runtime is
 * only downloaded when a visitor actually runs a browser demo. Vite emits the
 * .wasm file as a hashed asset of this site, so no third-party CDN is used.
 * Threads are disabled because GitHub Pages cannot send the COOP/COEP headers
 * that SharedArrayBuffer requires.
 */
export function loadOrt(): Promise<OrtModule> {
  ortPromise ??= import('onnxruntime-web/wasm').then((mod) => {
    const ort = ((mod as unknown as { default?: OrtModule }).default ?? mod) as OrtModule;
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.proxy = false;
    ort.env.logLevel = 'error';
    return ort;
  });
  return ortPromise;
}

export async function getSession(modelUrl: string): Promise<Ort.InferenceSession> {
  let session = sessions.get(modelUrl);
  if (!session) {
    session = loadOrt().then((ort) => ort.InferenceSession.create(modelUrl, { executionProviders: ['wasm'], graphOptimizationLevel: 'all' }));
    sessions.set(modelUrl, session);
    session.catch(() => sessions.delete(modelUrl));
  }
  return session;
}

export interface Prediction {
  index: number;
  label: string;
  probability: number;
}

export function softmax(values: ArrayLike<number>): Float32Array {
  let max = -Infinity;
  for (let i = 0; i < values.length; i++) max = Math.max(max, values[i]!);
  const out = new Float32Array(values.length);
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    out[i] = Math.exp(values[i]! - max);
    sum += out[i]!;
  }
  for (let i = 0; i < out.length; i++) out[i]! /= sum;
  return out;
}

/** True when values already look like a probability distribution. */
export function isProbabilityVector(values: ArrayLike<number>): boolean {
  let sum = 0;
  for (let i = 0; i < values.length; i++) {
    const v = values[i]!;
    if (v < -1e-6 || v > 1 + 1e-6) return false;
    sum += v;
  }
  return Math.abs(sum - 1) < 1e-3;
}

export function topK(probabilities: ArrayLike<number>, labels: string[], k: number): Prediction[] {
  return Array.from(probabilities, (p, index) => ({ index, probability: p, label: labels[index] ?? String(index) }))
    .sort((a, b) => b.probability - a.probability)
    .slice(0, k);
}
