import { SAMPLE_IMAGES, type RecentExport } from '../types';

const STORAGE_KEY = 'trimvault_recent_exports_v1';
const THEME_KEY = 'trimvault_theme_v1';

export const SEED_EXPORTS: RecentExport[] = [
  {
    id: 'seed-atrium',
    filename: 'atrium_facade_4x5.jpg',
    kind: 'image',
    thumbnail: SAMPLE_IMAGES.atrium,
    beforeBytes: 15518924, // 14.8 MB
    afterBytes: 3355443,   // 3.2 MB
    beforeMeta: '3024 × 4032',
    afterMeta: '1080 × 1350',
    filterName: 'Slate',
    filterIntensity: 75,
    createdAt: Date.now() - 1000 * 60 * 42,
    mimeType: 'image/jpeg',
    isSample: true,
  },
  {
    id: 'seed-bridge',
    filename: 'bridge_dusk_trim.mp4',
    kind: 'video',
    thumbnail: SAMPLE_IMAGES.bridge,
    beforeBytes: 42991616, // 41.0 MB
    afterBytes: 19293798,  // 18.4 MB
    beforeMeta: '00:30.0',
    afterMeta: '00:14.6',
    filterName: 'Original',
    filterIntensity: 100,
    createdAt: Date.now() - 1000 * 60 * 180,
    mimeType: 'video/mp4',
    isSample: true,
  },
  {
    id: 'seed-gear',
    filename: 'studio_gear_1x1.webp',
    kind: 'image',
    thumbnail: SAMPLE_IMAGES.headphones,
    beforeBytes: 2621440, // 2.5 MB
    afterBytes: 655360,   // 640 KB
    beforeMeta: '2048 × 2048',
    afterMeta: '1024 × 1024',
    filterName: 'Mono',
    filterIntensity: 85,
    createdAt: Date.now() - 1000 * 60 * 600,
    mimeType: 'image/webp',
    isSample: true,
  },
];

export function loadRecentExports(): RecentExport[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_EXPORTS;
    const parsed = JSON.parse(raw) as RecentExport[];
    if (!Array.isArray(parsed) || parsed.length === 0) return SEED_EXPORTS;
    return parsed.slice(0, 12);
  } catch {
    return SEED_EXPORTS;
  }
}

export function saveRecentExports(items: RecentExport[]): void {
  try {
    // Strip transient blob URLs so persisted metadata stays clean
    const serializable = items.slice(0, 12).map((item) => ({
      ...item,
      downloadUrl: item.downloadUrl?.startsWith('blob:') ? undefined : item.downloadUrl,
    }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serializable));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function loadThemePreference(): 'dark' | 'light' {
  try {
    const val = localStorage.getItem(THEME_KEY);
    return val === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveThemePreference(theme: 'dark' | 'light'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage quota errors cleanly
  }
}

const PRO_PREVIEW_KEY = 'trimvault_pro_preview_v1';

export function loadProPreviewPreference(): boolean {
  try {
    return localStorage.getItem(PRO_PREVIEW_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveProPreviewPreference(enabled: boolean): void {
  try {
    localStorage.setItem(PRO_PREVIEW_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage quota errors cleanly
  }
}
