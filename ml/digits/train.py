"""Train the starter handwritten-digit model used by the AI Playground.

Reproducible pipeline:
  1. Download MNIST (IDX files) from the torchvision S3 mirror and verify MD5s.
  2. Augment the training set with small random shifts/rotations so the model
     tolerates mouse/finger-drawn digits better.
  3. Train a scikit-learn MLP (784-256-128-10, ReLU, Adam).
  4. Export to ONNX (opset 17, probabilities as a plain tensor, no ZipMap).
  5. Re-evaluate the *exported ONNX file* on the untouched 10k test set with
     onnxruntime and write those numbers to model-card.json.

Nothing in the model card is hand-written: every metric is produced here.

Usage:
  python -m venv ml/.venv && ml/.venv/bin/pip install -r ml/digits/requirements.txt
  ml/.venv/bin/python ml/digits/train.py --out public/models/mnist-mlp
"""
from __future__ import annotations

import argparse
import datetime as dt
import gzip
import hashlib
import json
import struct
import time
import urllib.request
from pathlib import Path

import numpy as np

MIRROR = "https://ossci-datasets.s3.amazonaws.com/mnist/"
FILES = {
    "train_images": ("train-images-idx3-ubyte.gz", "f68b3c2dcbeaaa9fbdd348bbdeb94873"),
    "train_labels": ("train-labels-idx1-ubyte.gz", "d53e105ee54ea40749a09fcbcd1e9432"),
    "test_images": ("t10k-images-idx3-ubyte.gz", "9fb629c4189551a2d022fa330f9573f3"),
    "test_labels": ("t10k-labels-idx1-ubyte.gz", "ec29112dd5afa0611ce80d1b7f02629c"),
}


def download(data_dir: Path) -> dict[str, Path]:
    data_dir.mkdir(parents=True, exist_ok=True)
    paths = {}
    for key, (name, md5) in FILES.items():
        target = data_dir / name
        if not target.exists():
            print(f"downloading {name} …", flush=True)
            urllib.request.urlretrieve(MIRROR + name, target)
        digest = hashlib.md5(target.read_bytes()).hexdigest()
        if digest != md5:
            raise SystemExit(f"checksum mismatch for {name}: {digest} != {md5}")
        paths[key] = target
    return paths


def read_idx(path: Path) -> np.ndarray:
    with gzip.open(path, "rb") as fh:
        magic = struct.unpack(">I", fh.read(4))[0]
        ndim = magic & 0xFF
        shape = struct.unpack(">" + "I" * ndim, fh.read(4 * ndim))
        return np.frombuffer(fh.read(), dtype=np.uint8).reshape(shape)


def augment(images: np.ndarray, rng: np.random.Generator) -> np.ndarray:
    from scipy import ndimage

    out = np.empty_like(images)
    for i, img in enumerate(images):
        angle = rng.uniform(-12, 12)
        dx, dy = rng.integers(-2, 3, size=2)
        rotated = ndimage.rotate(img, angle, reshape=False, order=1, mode="constant", cval=0)
        out[i] = ndimage.shift(rotated, (dy, dx), order=0, mode="constant", cval=0)
    return out


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", default="public/models/mnist-mlp")
    parser.add_argument("--data", default="ml/data/mnist")
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--max-iter", type=int, default=40)
    args = parser.parse_args()

    import onnxruntime as ort
    import sklearn
    import skl2onnx
    from skl2onnx import convert_sklearn
    from skl2onnx.common.data_types import FloatTensorType
    from sklearn.metrics import accuracy_score, confusion_matrix
    from sklearn.neural_network import MLPClassifier

    rng = np.random.default_rng(args.seed)
    paths = download(Path(args.data))
    x_train = read_idx(paths["train_images"])
    y_train = read_idx(paths["train_labels"]).astype(np.int64)
    x_test = read_idx(paths["test_images"])
    y_test = read_idx(paths["test_labels"]).astype(np.int64)
    print(f"train {x_train.shape}, test {x_test.shape}", flush=True)

    t0 = time.time()
    x_aug = augment(x_train, rng)
    x_fit = np.concatenate([x_train, x_aug]).reshape(-1, 784).astype(np.float32) / 255.0
    y_fit = np.concatenate([y_train, y_train])
    print(f"augmentation done in {time.time() - t0:.1f}s → {x_fit.shape[0]} samples", flush=True)

    model = MLPClassifier(
        hidden_layer_sizes=(256, 128),
        activation="relu",
        solver="adam",
        alpha=1e-4,
        batch_size=256,
        learning_rate_init=1e-3,
        max_iter=args.max_iter,
        early_stopping=True,
        validation_fraction=0.05,
        n_iter_no_change=5,
        random_state=args.seed,
        verbose=True,
    )
    t0 = time.time()
    model.fit(x_fit, y_fit)
    train_seconds = time.time() - t0
    print(f"trained in {train_seconds:.1f}s, iterations={model.n_iter_}", flush=True)

    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    onnx_model = convert_sklearn(
        model,
        initial_types=[("input", FloatTensorType([None, 784]))],
        options={id(model): {"zipmap": False}},
        target_opset=17,
    )
    full_path = out / "model.full.onnx"
    full_path.write_bytes(onnx_model.SerializeToString())
    # Keep only the sub-graph that produces `probabilities`: the `label` branch
    # uses ArrayFeatureExtractor (ai.onnx.ml), which the browser runtime does
    # not need and may not support. The result uses standard ONNX ops only.
    import onnx
    from onnx import utils as onnx_utils

    onnx_path = out / "model.onnx"
    onnx_utils.extract_model(str(full_path), str(onnx_path), ["input"], ["probabilities"])
    full_path.unlink()
    pruned = onnx.load(str(onnx_path))
    ops = sorted({f"{n.domain or 'ai.onnx'}:{n.op_type}" for n in pruned.graph.node})
    print("ops:", ops, flush=True)

    # Evaluate the exported artefact, not the in-memory sklearn object.
    session = ort.InferenceSession(str(onnx_path), providers=["CPUExecutionProvider"])
    output_names = [o.name for o in session.get_outputs()]
    x_test_f = x_test.reshape(-1, 784).astype(np.float32) / 255.0
    (probs,) = session.run(output_names, {"input": x_test_f})
    preds = np.asarray(probs).argmax(axis=1)
    onnx_acc = float(accuracy_score(y_test, preds))
    sk_acc = float(accuracy_score(y_test, model.predict(x_test_f)))
    cm = confusion_matrix(y_test, preds).tolist()
    per_class = {str(c): round(cm[c][c] / max(1, sum(cm[c])), 4) for c in range(10)}
    print(f"test accuracy (onnx) = {onnx_acc:.4f}  (sklearn = {sk_acc:.4f})", flush=True)

    card = {
        "name": "mnist-mlp",
        "task": "handwritten digit classification (0-9)",
        "dataset": "MNIST — 60,000 training / 10,000 test images, 28x28 grayscale",
        "dataset_source": MIRROR,
        "augmentation": "one extra copy of the training set with random rotation (±12°) and shift (±2 px)",
        "architecture": "MLP 784 → 256 (ReLU) → 128 (ReLU) → 10 (softmax)",
        "framework": f"scikit-learn {sklearn.__version__}, exported with skl2onnx {skl2onnx.__version__} (opset 17)",
        "input": {"name": "input", "shape": [1, 784], "dtype": "float32", "range": "[0, 1], white digit on black"},
        "outputs": output_names,
        "operators": ops,
        "parameters": int(sum(w.size for w in model.coefs_) + sum(b.size for b in model.intercepts_)),
        "iterations": int(model.n_iter_),
        "train_seconds": round(train_seconds, 1),
        "test_accuracy": round(onnx_acc, 4),
        "test_accuracy_sklearn": round(sk_acc, 4),
        "per_class_recall": per_class,
        "test_samples": int(len(y_test)),
        "seed": args.seed,
        "file_bytes": onnx_path.stat().st_size,
        "trained_at": dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "limitations": [
            "Test accuracy is measured on MNIST, not on digits drawn in a browser; real-world accuracy on mouse or touch drawings is usually lower.",
            "A fully-connected network is sensitive to stroke thickness and position; the client centres and rescales the drawing like MNIST, but unusual handwriting styles may still be misread.",
            "Recognises single digits only; letters or several digits produce meaningless output.",
        ],
    }
    (out / "model-card.json").write_text(json.dumps(card, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps(card, indent=2), flush=True)


if __name__ == "__main__":
    main()
