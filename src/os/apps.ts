import type { LucideIcon } from 'lucide-react';
import {
  Award,
  BrainCircuit,
  Compass,
  FolderGit2,
  Mail,
  Newspaper,
  ScanEye,
  Settings2,
  SquareTerminal,
  UserRound,
  Layers,
} from 'lucide-react';
import type { MessageKey } from '@/i18n';

export type AppId =
  | 'about'
  | 'projects'
  | 'playground'
  | 'vision'
  | 'certifications'
  | 'career'
  | 'roadmap'
  | 'blog'
  | 'terminal'
  | 'contact'
  | 'system'
  | 'notfound';

export interface AppDef {
  id: AppId;
  title: MessageKey;
  description: MessageKey;
  icon: LucideIcon;
  /** Canonical route that opens the app. */
  path: string;
  /** Route prefixes owned by this app (first match wins). */
  prefixes: string[];
  /** Preferred window size on desktop (px). */
  size: { w: number; h: number };
  dock: boolean;
  desktop: boolean;
  /** Tailwind classes for the icon tile. */
  tile: string;
}

export const APPS: AppDef[] = [
  { id: 'about', title: 'app.about', description: 'app.about.desc', icon: UserRound, path: '/about', prefixes: ['/about'], size: { w: 760, h: 620 }, dock: true, desktop: true, tile: 'text-accent' },
  { id: 'projects', title: 'app.projects', description: 'app.projects.desc', icon: FolderGit2, path: '/projects', prefixes: ['/projects'], size: { w: 1040, h: 700 }, dock: true, desktop: true, tile: 'text-signal' },
  { id: 'playground', title: 'app.playground', description: 'app.playground.desc', icon: BrainCircuit, path: '/playground', prefixes: ['/playground'], size: { w: 960, h: 680 }, dock: true, desktop: true, tile: 'text-accent' },
  { id: 'vision', title: 'app.vision', description: 'app.vision.desc', icon: ScanEye, path: '/vision', prefixes: ['/vision'], size: { w: 1000, h: 700 }, dock: true, desktop: true, tile: 'text-info' },
  { id: 'certifications', title: 'app.certifications', description: 'app.certifications.desc', icon: Award, path: '/certifications', prefixes: ['/certifications'], size: { w: 900, h: 640 }, dock: true, desktop: true, tile: 'text-signal' },
  { id: 'career', title: 'app.career', description: 'app.career.desc', icon: Layers, path: '/skills', prefixes: ['/skills', '/experience', '/education'], size: { w: 900, h: 660 }, dock: true, desktop: true, tile: 'text-accent' },
  { id: 'roadmap', title: 'app.roadmap', description: 'app.roadmap.desc', icon: Compass, path: '/roadmap', prefixes: ['/roadmap'], size: { w: 900, h: 640 }, dock: false, desktop: true, tile: 'text-info' },
  { id: 'blog', title: 'app.blog', description: 'app.blog.desc', icon: Newspaper, path: '/blog', prefixes: ['/blog'], size: { w: 900, h: 700 }, dock: true, desktop: true, tile: 'text-signal' },
  { id: 'terminal', title: 'app.terminal', description: 'app.terminal.desc', icon: SquareTerminal, path: '/terminal', prefixes: ['/terminal'], size: { w: 760, h: 480 }, dock: true, desktop: true, tile: 'text-accent' },
  { id: 'contact', title: 'app.contact', description: 'app.contact.desc', icon: Mail, path: '/contact', prefixes: ['/contact'], size: { w: 560, h: 520 }, dock: false, desktop: true, tile: 'text-info' },
  { id: 'system', title: 'app.system', description: 'app.system.desc', icon: Settings2, path: '/system', prefixes: ['/system'], size: { w: 640, h: 620 }, dock: false, desktop: false, tile: 'text-fg-muted' },
];

export const NOT_FOUND_APP: AppDef = {
  id: 'notfound',
  title: 'app.notFound',
  description: 'app.notFound',
  icon: Settings2,
  path: '/404',
  prefixes: [],
  size: { w: 520, h: 360 },
  dock: false,
  desktop: false,
  tile: 'text-danger',
};

const byId = new Map<AppId, AppDef>([...APPS, NOT_FOUND_APP].map((a) => [a.id, a]));

export function getApp(id: AppId): AppDef {
  return byId.get(id) ?? NOT_FOUND_APP;
}

/**
 * Which app owns a path? `null` means the bare desktop ("/").
 * Unknown paths map to the not-found app.
 */
export function appForPath(pathname: string): AppId | null {
  const p = pathname.replace(/\/+$/, '') || '/';
  if (p === '/') return null;
  for (const app of APPS) {
    if (app.prefixes.some((prefix) => p === prefix || p.startsWith(`${prefix}/`))) return app.id;
  }
  return 'notfound';
}
