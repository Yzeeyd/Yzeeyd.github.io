import { useEffect, useRef, useState } from 'react';
import { ImageUp, Sparkles } from 'lucide-react';
import { useI18n } from '@/i18n';
import { usePrefs } from '@/lib/prefs';
import { track } from '@/lib/analytics';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/Primitives';
import type { RunnerProps } from '../registry';
import { getSession, isProbabilityVector, loadOrt, softmax, topK, type Prediction } from '../onnx';
import { parseImageConfig, rgbaToTensorData } from '../imagePreprocess';
import { PredictionBars } from './PredictionBars';

const MAX_BYTES = 15 * 1024 * 1024;

/** Generic ONNX image classifier configured entirely from the database row. */
export default function ImageClassifier({ demo, modelUrl }: RunnerProps) {
  const { t, locale } = useI18n();
  const { analyticsOptOut } = usePrefs();
  const cfg = parseImageConfig(demo.config);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'running' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [predictions, setPredictions] = useState<Prediction[] | null>(null);
  const [ms, setMs] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setPredictions(null);
    setError(null);
    if (!file.type.startsWith('image/') || file.size > MAX_BYTES) {
      setError(t('admin.fileTypeNotAllowed'));
      return;
    }
    try {
      setBitmap(await createImageBitmap(file));
      setPreviewUrl(URL.createObjectURL(file));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  async function classify() {
    if (!bitmap || !modelUrl) return;
    try {
      setStatus('running');
      setError(null);
      const size = cfg.inputSize;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      // centre-crop to a square, then resize
      const side = Math.min(bitmap.width, bitmap.height);
      ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
      const data = rgbaToTensorData(ctx.getImageData(0, 0, size, size).data, size, cfg);
      const [ort, session] = await Promise.all([loadOrt(), getSession(modelUrl)]);
      const inputName = cfg.inputName ?? session.inputNames[0]!;
      const dims = cfg.layout === 'NCHW' ? [1, 3, size, size] : [1, size, size, 3];
      const started = performance.now();
      const result = await session.run({ [inputName]: new ort.Tensor('float32', data, dims) });
      setMs(performance.now() - started);
      const out = result[cfg.outputName ?? session.outputNames[0]!]!.data as Float32Array;
      const probs = isProbabilityVector(out) ? out : softmax(out);
      setPredictions(topK(probs, demo.labels, cfg.topK));
      setStatus('idle');
      track('demo_run', `/playground/${demo.slug}`, { optOut: analyticsOptOut, locale });
    } catch (e) {
      setStatus('error');
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  return (
    <div className="flex flex-col gap-4 @2xl:flex-row">
      <div className="flex flex-col gap-3">
        <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
        <div className="flex h-64 w-64 items-center justify-center overflow-hidden rounded-xl border border-dashed border-line-strong bg-surface-2">
          {previewUrl ? <img src={previewUrl} alt="" className="h-full w-full object-cover" /> : <ImageUp className="h-8 w-8 text-fg-subtle" aria-hidden="true" />}
        </div>
        <div className="flex gap-2">
          <Button onClick={() => fileRef.current?.click()} icon={<ImageUp className="h-4 w-4" aria-hidden="true" />}>
            {t('ai.classifier.upload')}
          </Button>
          <Button variant="primary" onClick={() => void classify()} disabled={!bitmap || !modelUrl} loading={status === 'running'} icon={<Sparkles className="h-4 w-4" aria-hidden="true" />}>
            {t('ai.classifier.classify')}
          </Button>
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3" aria-live="polite">
        {error && <ErrorState error={error} />}
        {predictions && (
          <>
            <p className="text-sm font-medium">{t('ai.topPredictions')}</p>
            <PredictionBars predictions={predictions} />
            {ms !== null && <p className="text-xs text-fg-subtle">{t('ai.inferenceTime', { ms: ms.toFixed(1) })}</p>}
          </>
        )}
      </div>
    </div>
  );
}
