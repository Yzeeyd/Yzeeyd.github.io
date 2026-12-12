import { useEffect, useRef, useState } from 'react';
import { Eraser, Sparkles } from 'lucide-react';
import { useI18n } from '@/i18n';
import { usePrefs } from '@/lib/prefs';
import { track } from '@/lib/analytics';
import { Button } from '@/components/ui/Button';
import { ErrorState } from '@/components/ui/Primitives';
import type { RunnerProps } from '../registry';
import { getSession, isProbabilityVector, loadOrt, softmax, topK, type Prediction } from '../onnx';
import { preprocessDigit, rgbaToInk } from '../digits';
import { PredictionBars } from './PredictionBars';

const SIZE = 280;

export default function DigitRecognizer({ demo, modelUrl }: RunnerProps) {
  const { t, locale } = useI18n();
  const { analyticsOptOut } = usePrefs();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const previewRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [hasInk, setHasInk] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'running' | 'error'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [predictions, setPredictions] = useState<Prediction[] | null>(null);
  const [ms, setMs] = useState<number | null>(null);

  useEffect(() => {
    clear();
    // Warm up: start fetching the runtime and model in the background.
    if (modelUrl) {
      setStatus('loading');
      getSession(modelUrl)
        .then(() => setStatus('idle'))
        .catch((e: unknown) => {
          setStatus('error');
          setError(e instanceof Error ? e.message : String(e));
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelUrl]);

  function ctx2d() {
    return canvasRef.current?.getContext('2d', { willReadFrequently: true }) ?? null;
  }

  function clear() {
    const ctx = ctx2d();
    if (!ctx) return;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, SIZE, SIZE);
    setHasInk(false);
    setPredictions(null);
    setMs(null);
    const p = previewRef.current?.getContext('2d');
    if (p) {
      p.fillStyle = '#000';
      p.fillRect(0, 0, 28, 28);
    }
  }

  function point(e: React.PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - rect.left) / rect.width) * SIZE, y: ((e.clientY - rect.top) / rect.height) * SIZE };
  }

  function stroke(from: { x: number; y: number }, to: { x: number; y: number }) {
    const ctx = ctx2d();
    if (!ctx) return;
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 20;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }

  async function predict() {
    const ctx = ctx2d();
    if (!ctx || !modelUrl) return;
    const img = ctx.getImageData(0, 0, SIZE, SIZE);
    const input = preprocessDigit(rgbaToInk(img.data), SIZE, SIZE);
    if (!input) {
      setError(t('ai.digits.empty'));
      return;
    }
    setError(null);
    drawPreview(input);
    try {
      setStatus('running');
      const session = await getSession(modelUrl);
      const ort = await loadOrt();
      const inputName = session.inputNames[0]!;
      const started = performance.now();
      const result = await session.run({ [inputName]: new ort.Tensor('float32', input, [1, 784]) });
      setMs(performance.now() - started);
      const outName = session.outputNames.includes('probabilities') ? 'probabilities' : session.outputNames[session.outputNames.length - 1]!;
      const raw = result[outName]!.data as Float32Array;
      const probs = isProbabilityVector(raw) ? raw : softmax(raw);
      const labels = demo.labels.length === probs.length ? demo.labels : Array.from({ length: probs.length }, (_, i) => String(i));
      setPredictions(topK(probs, labels, 3));
      setStatus('idle');
      track('demo_run', `/playground/${demo.slug}`, { optOut: analyticsOptOut, locale });
    } catch (e) {
      setStatus('error');
      setError(e instanceof Error ? e.message : String(e));
    }
  }

  function drawPreview(input: Float32Array) {
    const p = previewRef.current?.getContext('2d');
    if (!p) return;
    const img = p.createImageData(28, 28);
    input.forEach((v, i) => {
      const c = Math.round(v * 255);
      img.data.set([c, c, c, 255], i * 4);
    });
    p.putImageData(img, 0, 0);
  }

  return (
    <div className="flex flex-col gap-4 @2xl:flex-row">
      <div className="flex flex-col gap-3">
        <p className="text-sm text-fg-muted" id="digit-instructions">
          {t('ai.digits.draw')}
        </p>
        <canvas
          ref={canvasRef}
          width={SIZE}
          height={SIZE}
          role="img"
          aria-label={t('ai.digits.canvasLabel')}
          aria-describedby="digit-instructions"
          className="aspect-square w-full max-w-[280px] touch-none rounded-xl border border-line-strong bg-black"
          style={{ cursor: 'crosshair' }}
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            drawing.current = true;
            const p = point(e);
            last.current = p;
            stroke(p, { x: p.x + 0.1, y: p.y + 0.1 });
            setHasInk(true);
          }}
          onPointerMove={(e) => {
            if (!drawing.current || !last.current) return;
            const p = point(e);
            stroke(last.current, p);
            last.current = p;
          }}
          onPointerUp={() => {
            drawing.current = false;
            last.current = null;
            void predict();
          }}
          onPointerCancel={() => {
            drawing.current = false;
          }}
        />
        <div className="flex gap-2">
          <Button onClick={clear} icon={<Eraser className="h-4 w-4" aria-hidden="true" />}>
            {t('ai.digits.clear')}
          </Button>
          <Button
            variant="primary"
            onClick={() => void predict()}
            disabled={!hasInk || !modelUrl}
            loading={status === 'running'}
            icon={<Sparkles className="h-4 w-4" aria-hidden="true" />}
          >
            {t('ai.digits.predict')}
          </Button>
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        {status === 'loading' && <p className="text-sm text-fg-muted">{t('ai.loadingModel')}</p>}
        {status === 'error' && error && <ErrorState error={error} />}
        {status !== 'error' && error && <p className="text-sm text-signal">{error}</p>}
        <div className="flex items-center gap-3">
          <canvas ref={previewRef} width={28} height={28} className="h-14 w-14 rounded border border-line [image-rendering:pixelated]" aria-hidden="true" />
          <span className="text-xs text-fg-subtle">{t('ai.digits.preview')}</span>
        </div>
        {predictions && (
          <div aria-live="polite">
            <p className="text-sm font-medium text-fg">{t('ai.topPredictions')}</p>
            <p className="mt-1 font-mono text-5xl font-semibold text-accent" aria-label={`${t('ai.topPredictions')}: ${predictions[0]?.label}`}>
              {predictions[0]?.label}
            </p>
            <PredictionBars predictions={predictions} />
            {ms !== null && <p className="mt-2 text-xs text-fg-subtle">{t('ai.inferenceTime', { ms: ms.toFixed(1) })}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
