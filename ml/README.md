# ml/

Reproducible training code for the models bundled with the site.

- `digits/train.py`: trains the starter handwritten-digit MLP on MNIST, exports it to ONNX and writes `public/models/mnist-mlp/model-card.json` with metrics measured on the exported file. See [docs/AI.md](../docs/AI.md#the-starter-digit-model).

`ml/.venv/` and `ml/data/` (downloaded datasets) are git-ignored.
