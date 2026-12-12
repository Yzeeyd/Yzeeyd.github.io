import type { Prediction } from '../onnx';

export function PredictionBars({ predictions }: { predictions: Prediction[] }) {
  return (
    <ol className="mt-3 flex flex-col gap-1.5">
      {predictions.map((p) => {
        const pct = p.probability * 100;
        return (
          <li key={p.index} className="grid grid-cols-[minmax(3rem,10rem)_1fr_3.5rem] items-center gap-2 text-sm">
            <span className="truncate font-mono text-fg" dir="auto">
              {p.label}
            </span>
            <span className="h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
              <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.max(1, pct)}%` }} />
            </span>
            <span className="text-end font-mono text-xs text-fg-muted tabular-nums">{pct.toFixed(1)}%</span>
          </li>
        );
      })}
    </ol>
  );
}
