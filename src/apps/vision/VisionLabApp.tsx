import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Camera, CameraOff, Grid3x3, ImageUp, ShieldCheck } from 'lucide-react';
import { useI18n } from '@/i18n';
import type { MessageKey } from '@/i18n/en';
import { useDocumentMeta } from '@/lib/seo';
import { errorMessage } from '@/lib/utils';
import { AppPage } from '@/components/AppPage';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Primitives';
import { Field, Select } from '@/components/ui/Form';
import { runOperation, type CvOperation } from '@/features/vision/cv';

const OPERATIONS: CvOperation[] = ['original', 'grayscale', 'blur', 'sobel', 'canny', 'threshold', 'sharpen', 'invert'];
const MAX_SIDE = 480;
const CAMERA_SIDE = 320;
const ACCEPTED = ['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'];
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

interface Stats {
  w: number;
  h: number;
  ms: number;
  otsu: number | null;
}

/** Deterministic test pattern: gradient, shapes and text-like bars. */
function drawTestPattern(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#1d2b3a');
  g.addColorStop(1, '#a7b8c9');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#f4f7fa';
  ctx.beginPath();
  ctx.arc(w * 0.28, h * 0.42, h * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0b1117';
  ctx.fillRect(w * 0.55, h * 0.18, w * 0.3, h * 0.36);
  ctx.strokeStyle = '#34d3a0';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(w * 0.08, h * 0.9);
  ctx.lineTo(w * 0.5, h * 0.7);
  ctx.lineTo(w * 0.92, h * 0.88);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 ? '#0b1117' : '#f4f7fa';
    ctx.fillRect(w * 0.55 + i * (w * 0.0375), h * 0.62, w * 0.0375, h * 0.12);
  }
}

function Histogram({ data, marker, label }: { data: Uint32Array | null; marker: number | null; label: string }) {
  if (!data) return null;
  let max = 1;
  for (let i = 0; i < data.length; i++) if (data[i]! > max) max = data[i]!;
  const points = Array.from(data, (v, i) => `${i},${100 - (v / max) * 100}`).join(' ');
  return (
    <figure className="flex flex-col gap-1">
      <figcaption className="label-mono">{label}</figcaption>
      <svg viewBox="0 0 255 100" preserveAspectRatio="none" className="h-24 w-full rounded-md border border-line bg-surface-2" role="img" aria-label={label} style={{ direction: 'ltr' }}>
        <polygon points={`0,100 ${points} 255,100`} className="fill-accent/30 stroke-accent" strokeWidth="0.8" vectorEffect="non-scaling-stroke" />
        {marker != null && <line x1={marker} x2={marker} y1={0} y2={100} className="stroke-signal" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />}
      </svg>
    </figure>
  );
}

export default function VisionLabApp() {
  const { t, formatNumber } = useI18n();
  useDocumentMeta({ title: t('vision.title'), path: 'vision', description: t('vision.intro') });

  const sourceRef = useRef<HTMLCanvasElement>(null);
  const outputRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [op, setOp] = useState<CvOperation>('canny');
  const [sigma, setSigma] = useState(2);
  const [hasImage, setHasImage] = useState(false);
  const [cameraOn, setCameraOn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<Stats | null>(null);
  const [hist, setHist] = useState<Uint32Array | null>(null);

  const process = useCallback(() => {
    const src = sourceRef.current;
    const out = outputRef.current;
    if (!src || !out || src.width === 0) return;
    const sctx = src.getContext('2d', { willReadFrequently: true });
    const octx = out.getContext('2d');
    if (!sctx || !octx) return;
    const { width: w, height: h } = src;
    const pixels = sctx.getImageData(0, 0, w, h);
    const t0 = performance.now();
    const res = runOperation(op, pixels.data, w, h, sigma);
    const ms = performance.now() - t0;
    out.width = w;
    out.height = h;
    octx.putImageData(new ImageData(res.rgba, w, h), 0, 0);
    setStats({ w, h, ms, otsu: res.otsu });
    setHist(res.histogram);
  }, [op, sigma]);

  const processRef = useRef(process);
  useEffect(() => {
    processRef.current = process;
    if (hasImage && !cameraOn) process();
  }, [process, hasImage, cameraOn]);

  const drawToSource = useCallback((draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void, srcW: number, srcH: number, maxSide = MAX_SIDE) => {
    const canvas = sourceRef.current;
    if (!canvas) return;
    const scale = Math.min(1, maxSide / Math.max(srcW, srcH));
    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    draw(ctx, w, h);
    setHasImage(true);
  }, []);

  const stopCamera = useCallback(() => {
    if (rafRef.current != null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setCameraOn(false);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  const onFile = async (file: File | undefined) => {
    setError(null);
    if (!file) return;
    if (!ACCEPTED.includes(file.type) || file.size > MAX_UPLOAD_BYTES) {
      setError(t('common.invalidFile'));
      return;
    }
    stopCamera();
    try {
      const bitmap = await createImageBitmap(file);
      drawToSource((ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h), bitmap.width, bitmap.height);
      bitmap.close();
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const onSample = () => {
    setError(null);
    stopCamera();
    drawToSource(drawTestPattern, 480, 320);
  };

  const startCamera = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(t('vision.cameraError', { msg: 'getUserMedia unavailable' }));
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play();
      setCameraOn(true);
      let last = 0;
      const loop = (now: number) => {
        rafRef.current = requestAnimationFrame(loop);
        if (now - last < 66 || video.videoWidth === 0) return; // ~15 fps
        last = now;
        drawToSource((ctx, w, h) => ctx.drawImage(video, 0, 0, w, h), video.videoWidth, video.videoHeight, CAMERA_SIDE);
        processRef.current();
      };
      rafRef.current = requestAnimationFrame(loop);
    } catch (e) {
      stopCamera();
      setError(t('vision.cameraError', { msg: errorMessage(e) }));
    }
  };

  return (
    <AppPage title={t('vision.title')} subtitle={t('vision.intro')} wide>
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="info">{t('ai.runner.browser')}</Badge>
          <span className="inline-flex items-center gap-1.5 text-xs text-fg-muted">
            <ShieldCheck className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            {t('vision.privacy')}
          </span>
        </div>

        <section aria-label={t('vision.source')} className="flex flex-wrap items-end gap-3">
          <input
            ref={fileRef}
            type="file"
            accept={ACCEPTED.join(',')}
            className="sr-only"
            tabIndex={-1}
            aria-hidden="true"
            onChange={(e) => {
              void onFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <Button icon={<ImageUp className="h-4 w-4" aria-hidden="true" />} onClick={() => fileRef.current?.click()}>
            {t('vision.upload')}
          </Button>
          {cameraOn ? (
            <Button icon={<CameraOff className="h-4 w-4" aria-hidden="true" />} onClick={stopCamera}>
              {t('vision.stopCamera')}
            </Button>
          ) : (
            <Button icon={<Camera className="h-4 w-4" aria-hidden="true" />} onClick={() => void startCamera()}>
              {t('vision.camera')}
            </Button>
          )}
          <Button icon={<Grid3x3 className="h-4 w-4" aria-hidden="true" />} onClick={onSample}>
            {t('vision.sample')}
          </Button>
          <Field label={t('vision.operation')} className="min-w-44">
            {({ id }) => (
              <Select id={id} value={op} onChange={(e) => setOp(e.target.value as CvOperation)}>
                {OPERATIONS.map((o) => (
                  <option key={o} value={o}>
                    {t(`vision.op.${o}` as MessageKey)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          {(op === 'blur' || op === 'canny') && (
            <Field label={`${t('vision.sigma')} (σ = ${formatNumber(sigma)})`} className="min-w-44">
              {({ id }) => (
                <input
                  id={id}
                  type="range"
                  min={0.5}
                  max={5}
                  step={0.5}
                  value={sigma}
                  onChange={(e) => setSigma(Number(e.target.value))}
                  className="h-10 w-full accent-[var(--color-accent)]"
                />
              )}
            </Field>
          )}
        </section>

        {error && (
          <p role="alert" className="rounded-lg border border-danger/40 bg-danger-soft px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}

        <video ref={videoRef} className="hidden" playsInline muted aria-hidden="true" />

        <div className="grid gap-4 @2xl:grid-cols-2">
          <figure className="flex flex-col gap-2">
            <figcaption className="label-mono">{t('vision.original')}</figcaption>
            <div className="dot-grid flex min-h-48 items-center justify-center overflow-hidden rounded-xl border border-line bg-surface-2">
              <canvas ref={sourceRef} className={hasImage ? 'h-auto max-w-full' : 'hidden'} width={0} height={0} aria-label={t('vision.original')} role="img" />
              {!hasImage && <p className="p-6 text-center text-sm text-fg-muted">{t('vision.noImage')}</p>}
            </div>
          </figure>
          <figure className="flex flex-col gap-2">
            <figcaption className="label-mono">
              {t('vision.result')} · {t(`vision.op.${op}` as MessageKey)}
            </figcaption>
            <div className="flex min-h-48 items-center justify-center overflow-hidden rounded-xl border border-line bg-surface-2">
              <canvas ref={outputRef} className={hasImage ? 'h-auto max-w-full' : 'hidden'} width={0} height={0} aria-label={t('vision.result')} role="img" />
            </div>
          </figure>
        </div>

        {stats && hasImage && (
          <div className="grid gap-4 @2xl:grid-cols-[1fr_2fr]">
            <div className="flex flex-col gap-1 font-mono text-xs text-fg-muted">
              <p>{t('vision.time', { w: formatNumber(stats.w), h: formatNumber(stats.h), ms: stats.ms.toFixed(1) })}</p>
              {stats.otsu != null && <p>{t('vision.otsu', { t: stats.otsu })}</p>}
            </div>
            <Histogram data={hist} marker={stats.otsu} label={t('vision.histogram')} />
          </div>
        )}

        <p className="text-sm text-fg-muted">
          <Link to="/playground" className="text-accent underline-offset-4 hover:underline">
            {t('vision.classifyHint')}
          </Link>
        </p>
      </div>
    </AppPage>
  );
}
