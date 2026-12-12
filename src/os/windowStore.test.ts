import { clampRect, initialWindows, MIN_W, topWindow, windowsReducer } from './windowStore';

const area = { w: 1200, h: 800 };

describe('window manager reducer', () => {
  it('opens, focuses and stacks windows', () => {
    let s = windowsReducer(initialWindows, { type: 'open', id: 'about', path: '/about', size: { w: 600, h: 400 }, area });
    s = windowsReducer(s, { type: 'open', id: 'projects', path: '/projects', size: { w: 600, h: 400 }, area });
    expect(topWindow(s)?.id).toBe('projects');
    s = windowsReducer(s, { type: 'focus', id: 'about' });
    expect(topWindow(s)?.id).toBe('about');
  });

  it('re-opening an app updates its path instead of duplicating it', () => {
    let s = windowsReducer(initialWindows, { type: 'open', id: 'projects', path: '/projects', size: { w: 600, h: 400 }, area });
    s = windowsReducer(s, { type: 'open', id: 'projects', path: '/projects/x', size: { w: 600, h: 400 }, area });
    expect(s.windows).toHaveLength(1);
    expect(s.windows[0]!.path).toBe('/projects/x');
  });

  it('minimize and close remove windows from the top', () => {
    let s = windowsReducer(initialWindows, { type: 'open', id: 'about', path: '/about', size: { w: 600, h: 400 }, area });
    s = windowsReducer(s, { type: 'minimize', id: 'about' });
    expect(topWindow(s)).toBeUndefined();
    s = windowsReducer(s, { type: 'close', id: 'about' });
    expect(s.windows).toHaveLength(0);
  });

  it('clampRect keeps windows reachable and above the minimum size', () => {
    const r = clampRect({ x: 5000, y: -50, w: 10, h: 10 }, area);
    expect(r.w).toBe(MIN_W);
    expect(r.y).toBe(0);
    expect(r.x).toBeLessThan(area.w);
  });
});
