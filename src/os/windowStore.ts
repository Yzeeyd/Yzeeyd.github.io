import type { AppId } from './apps';

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WindowState {
  id: AppId;
  /** Route (pathname + search) currently shown inside the window. */
  path: string;
  z: number;
  minimized: boolean;
  maximized: boolean;
  rect: Rect;
}

export interface WindowsState {
  windows: WindowState[];
  zTop: number;
  opened: number;
}

export type WindowAction =
  | { type: 'open'; id: AppId; path: string; size: { w: number; h: number }; area: { w: number; h: number } }
  | { type: 'focus'; id: AppId }
  | { type: 'close'; id: AppId }
  | { type: 'minimize'; id: AppId }
  | { type: 'toggleMaximize'; id: AppId }
  | { type: 'setRect'; id: AppId; rect: Partial<Rect>; area?: { w: number; h: number } };

export const MIN_W = 340;
export const MIN_H = 240;

export const initialWindows: WindowsState = { windows: [], zTop: 10, opened: 0 };

export function clampRect(rect: Rect, area: { w: number; h: number }): Rect {
  const w = Math.max(Math.min(rect.w, area.w), Math.min(MIN_W, area.w));
  const h = Math.max(Math.min(rect.h, area.h), Math.min(MIN_H, area.h));
  // keep at least the title bar reachable
  const x = Math.min(Math.max(rect.x, 0), Math.max(0, area.w - Math.min(w, 120)));
  const y = Math.min(Math.max(rect.y, 0), Math.max(0, area.h - 44));
  return { x, y, w, h };
}

export function windowsReducer(state: WindowsState, action: WindowAction): WindowsState {
  switch (action.type) {
    case 'open': {
      const existing = state.windows.find((w) => w.id === action.id);
      const zTop = state.zTop + 1;
      if (existing) {
        return {
          ...state,
          zTop,
          windows: state.windows.map((w) => (w.id === action.id ? { ...w, path: action.path, minimized: false, z: zTop } : w)),
        };
      }
      const n = state.opened;
      const w = Math.min(action.size.w, action.area.w - 32);
      const h = Math.min(action.size.h, action.area.h - 24);
      const baseX = Math.max(16, Math.round((action.area.w - w) / 2) - 60);
      const baseY = Math.max(12, Math.round((action.area.h - h) / 2) - 40);
      const rect = clampRect({ x: baseX + (n % 6) * 28, y: baseY + (n % 6) * 24, w, h }, action.area);
      return {
        zTop,
        opened: n + 1,
        windows: [...state.windows, { id: action.id, path: action.path, z: zTop, minimized: false, maximized: false, rect }],
      };
    }
    case 'focus': {
      const target = state.windows.find((w) => w.id === action.id);
      if (!target) return state;
      if (!target.minimized && target.z === state.zTop) return state;
      const zTop = state.zTop + 1;
      return { ...state, zTop, windows: state.windows.map((w) => (w.id === action.id ? { ...w, z: zTop, minimized: false } : w)) };
    }
    case 'close':
      return { ...state, windows: state.windows.filter((w) => w.id !== action.id) };
    case 'minimize':
      return { ...state, windows: state.windows.map((w) => (w.id === action.id ? { ...w, minimized: true } : w)) };
    case 'toggleMaximize':
      return { ...state, windows: state.windows.map((w) => (w.id === action.id ? { ...w, maximized: !w.maximized } : w)) };
    case 'setRect':
      return {
        ...state,
        windows: state.windows.map((w) => {
          if (w.id !== action.id) return w;
          const next = { ...w.rect, ...action.rect };
          return { ...w, rect: action.area ? clampRect(next, action.area) : next };
        }),
      };
    default:
      return state;
  }
}

/** The visible window with the highest z-index (the focused one). */
export function topWindow(state: WindowsState, exclude?: AppId): WindowState | undefined {
  return state.windows
    .filter((w) => !w.minimized && w.id !== exclude)
    .reduce<WindowState | undefined>((top, w) => (!top || w.z > top.z ? w : top), undefined);
}
