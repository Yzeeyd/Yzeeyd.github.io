import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { AiDemo } from '@/types/content';
import type { MessageKey } from '@/i18n';
import { mediaUrl } from '@/lib/supabase';
import { assetUrl } from '@/lib/env';

/**
 * AI demo runners. A demo row in the database names a runner; the runner is
 * the front-end module that knows how to execute it. To add a new kind of
 * demo, add a component under ./runners and register it here — no database
 * migration is needed (the `runner` column is free text).
 */
export interface RunnerProps {
  demo: AiDemo;
  modelUrl: string | null;
  allowedEmbedHosts: string[];
}

export type RunnerKind = 'browser' | 'external' | 'embed';

export interface RunnerDef {
  id: string;
  kind: RunnerKind;
  badge: MessageKey;
  /** Browser runners cannot run without a model file. */
  needsModel: boolean;
  Component: LazyExoticComponent<ComponentType<RunnerProps>>;
  /** Shown in the admin editor. */
  description: string;
}

export const RUNNERS: Record<string, RunnerDef> = {
  'digit-recognizer': {
    id: 'digit-recognizer',
    kind: 'browser',
    badge: 'ai.runner.browser',
    needsModel: true,
    Component: lazy(() => import('./runners/DigitRecognizer')),
    description: 'Draw a digit; runs an ONNX model with input [1,784] (28×28, 0–1) and 10 outputs.',
  },
  'image-classifier': {
    id: 'image-classifier',
    kind: 'browser',
    badge: 'ai.runner.browser',
    needsModel: true,
    Component: lazy(() => import('./runners/ImageClassifier')),
    description: 'Upload an image; runs an ONNX image classifier. Configure inputSize, mean, std, layout and labels.',
  },
  'external-link': {
    id: 'external-link',
    kind: 'external',
    badge: 'ai.runner.external',
    needsModel: false,
    Component: lazy(() => import('./runners/ExternalDemo')),
    description: 'Links to a demo hosted elsewhere (Hugging Face Space, Colab, Streamlit…). Requires external_url.',
  },
  embed: {
    id: 'embed',
    kind: 'embed',
    badge: 'ai.runner.embed',
    needsModel: false,
    Component: lazy(() => import('./runners/EmbedDemo')),
    description: 'Embeds an approved https page in a sandboxed iframe after visitor consent. Host must be in Settings → embed allow-list.',
  },
};

export function getRunner(id: string): RunnerDef | null {
  return Object.prototype.hasOwnProperty.call(RUNNERS, id) ? RUNNERS[id]! : null;
}

/** Model file URL: uploaded file (media bucket) wins over a configured URL. */
export function resolveModelUrl(demo: Pick<AiDemo, 'model_path' | 'model_url'>): string | null {
  if (demo.model_path) return mediaUrl(demo.model_path);
  if (demo.model_url) return demo.model_url.startsWith('/') ? assetUrl(demo.model_url) : demo.model_url;
  return null;
}

export type DemoAvailability =
  | { ok: true }
  | { ok: false; reason: 'unsupported' | 'model-missing' | 'url-missing' };

export function demoAvailability(demo: AiDemo): DemoAvailability {
  const runner = getRunner(demo.runner);
  if (!runner) return { ok: false, reason: 'unsupported' };
  if (runner.needsModel && !resolveModelUrl(demo)) return { ok: false, reason: 'model-missing' };
  if (runner.kind === 'external' && !demo.external_url) return { ok: false, reason: 'url-missing' };
  if (runner.kind === 'embed' && !demo.embed_url) return { ok: false, reason: 'url-missing' };
  return { ok: true };
}

/** Is `url` on an allow-listed host (exact host or a subdomain of it)? */
export function isAllowedEmbed(url: string, allowedHosts: string[]): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return allowedHosts.some((h) => host === h || host.endsWith(`.${h}`));
  } catch {
    return false;
  }
}
