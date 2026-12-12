# AI Playground and Computer Vision Lab

**Principle:** nothing here is simulated. Every prediction comes from running a real model in your browser, and every image operation is real computation on pixels. If a demo has no model, it says so ("requires a trained model") instead of showing invented output. No paid APIs, no server calls, no uploads; images and drawings never leave the device.

## What works today

| Feature | Status | How |
| --- | --- | --- |
| **Handwritten digit recognizer** | ✅ Real model, works out of the box | `public/models/mnist-mlp/model.onnx` (a starter model trained in this repo, see below) run with ONNX Runtime Web |
| **Computer Vision Lab** | ✅ Real classical CV, no model needed | Grayscale, Gaussian blur, Sobel edges, Canny edges, Otsu threshold, sharpen, invert and a live histogram, all in TypeScript on canvas pixels. Works on uploaded images, the camera or a generated test pattern. |
| **Image classifier runner** | ⚙️ Ready, **requires your trained model** | Upload an `.onnx` image classifier plus labels in the admin; until then the demo is not runnable. |
| **External / embedded demos** | ⚙️ Ready, requires a URL | Link to, or embed (allow-listed hosts only), demos you host elsewhere, such as a Hugging Face Space. |

## The starter digit model

Trained by `ml/digits/train.py`. All figures below are written by the script into `public/models/mnist-mlp/model-card.json`, measured on the **exported ONNX file** with onnxruntime. None are typed in by hand.

- **Data:** MNIST, 60,000 training and 10,000 test images (MD5-verified download), plus one augmented copy of the training set (±12° rotation, ±2 px shift).
- **Model:** MLP 784 → 256 → 128 → 10 (ReLU, softmax), 235,146 parameters, 0.94 MB. Built with scikit-learn and exported with skl2onnx (opset 17).
- **Result:** **98.52 % accuracy on the 10,000-image MNIST test set**. Per-class recall ranges from 96.93 % (digit 9) to 99.49 % (digit 0).
- **Limitations** (also shown to visitors): accuracy on mouse or touch drawings is usually lower than on MNIST; the network is sensitive to stroke thickness and position; it recognises single digits only.
- **Parity check:** `src/features/ai/onnx-parity.test.ts` runs the same model through onnxruntime-web in Node and checks that the probabilities match the Python pipeline to four decimals.

This is a starter demo meant to prove the pipeline end to end. It is **not presented as a research result**; put your own projects and models in the CMS.

### Re-training

```bash
python3 -m venv ml/.venv
ml/.venv/bin/pip install -r ml/digits/requirements.txt
ml/.venv/bin/python ml/digits/train.py --out public/models/mnist-mlp
```

It takes about a minute on a laptop CPU and overwrites `model.onnx` and `model-card.json`. Paste the updated figures into the demo's model card in the admin.

## In-browser preprocessing

To match MNIST, the digit canvas is processed in `src/features/ai/digits.ts` (unit-tested):

1. Crop to the ink bounding box.
2. Scale the longest side to 20 px, keeping the aspect ratio.
3. Paste into a 28×28 frame, centred on the **centre of mass**.
4. Flatten to `Float32Array(784)` in [0, 1], white on black.

## Adding your own model

1. Export to **ONNX**. Keep operators simple (MatMul/Conv/Relu/Softmax and similar) so the wasm backend supports them. Check with `onnx.checker`.
2. In **Admin → AI demos → New**:
   - **Runner:** `image-classifier` (or `digit-recognizer` for a `[1,784]` input).
   - **Model:** upload the `.onnx` file (≤25 MiB, stored in `media/models/`) or give an https URL that serves it with CORS.
   - **Labels:** one class name per line, in output order.
   - **Configuration (JSON)** for image models:
     ```json
     {"inputSize": 224, "mean": [0.485, 0.456, 0.406], "std": [0.229, 0.224, 0.225], "layout": "NCHW"}
     ```
     `layout` is `NCHW` (PyTorch default) or `NHWC` (TensorFlow default). Optional: `scale` (pixels are divided by it before mean/std, default 255), `topK` (default 5), `inputName` and `outputName`.
   - **Model card:** training data, evaluation method and metrics **you measured**, intended use and limitations.
3. Preview, then publish.

Models larger than about 25 MB are slow to download on mobile. Consider quantising (`onnxruntime.quantization.quantize_dynamic`) or hosting them elsewhere and using `model_url`.

### Adding a new kind of demo (developers)

Runners are registered in `src/features/ai/registry.ts`:

```ts
'my-runner': {
  id: 'my-runner',
  kind: 'browser',          // 'browser' | 'external' | 'embed'
  needsModel: true,         // the demo shows "requires a trained model" until one is set
  badge: 'ai.runner.browser',
  description: '…',
  Component: lazy(() => import('./runners/MyRunner')),
},
```

The `runner` column is free text, so no migration is needed. Unknown runner names are shown as "unsupported", never executed.

## Computer Vision Lab internals

`src/features/vision/cv.ts` contains pure functions on `Float32Array` grayscale images:

| Operation | Implementation |
| --- | --- |
| Grayscale | ITU-R BT.601 luma |
| Gaussian blur | Separable convolution, kernel radius ⌈3σ⌉, clamped borders |
| Sobel | 3×3 gradients, magnitude and direction |
| Canny | Gaussian, Sobel, non-maximum suppression and hysteresis (thresholds relative to the max gradient) |
| Threshold | Otsu's method on a 256-bin histogram |
| Sharpen / invert | 3×3 sharpening kernel (centre 5, neighbours −1) on RGB, and pixel inversion |

Each operation is unit-tested on synthetic images with known answers, such as edges at a step boundary and an Otsu threshold between two modes. Images are downscaled to at most 480 px on the long side for interactivity, and processing time is shown honestly.
