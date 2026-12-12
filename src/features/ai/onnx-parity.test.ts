// @vitest-environment node
/**
 * Runs the real bundled ONNX model with onnxruntime-web (WASM, the same
 * runtime the browser uses) on MNIST test images and checks the predictions
 * against reference probabilities computed by onnxruntime in Python.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as ort from 'onnxruntime-web/wasm';
import fixtures from './__fixtures__/mnist-samples.json';

const modelPath = fileURLToPath(new URL('../../../public/models/mnist-mlp/model.onnx', import.meta.url));

describe('MNIST ONNX model parity', () => {
  it('matches Python reference probabilities on 12 MNIST test digits', async () => {
    ort.env.wasm.numThreads = 1;
    const session = await ort.InferenceSession.create(readFileSync(modelPath));
    const outName = session.outputNames.includes('probabilities') ? 'probabilities' : session.outputNames.at(-1)!;
    let correct = 0;
    for (const s of fixtures.samples) {
      const input = Float32Array.from(s.pixels, (p) => p / 255);
      const res = await session.run({ [session.inputNames[0]!]: new ort.Tensor('float32', input, [1, 784]) });
      const probs = Array.from(res[outName]!.data as Float32Array);
      probs.forEach((p, i) => expect(p).toBeCloseTo(s.probabilities[i]!, 4));
      if (probs.indexOf(Math.max(...probs)) === s.label) correct++;
    }
    expect(correct).toBe(fixtures.samples.length);
  }, 30_000);
});
