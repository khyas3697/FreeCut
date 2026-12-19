export type AppScreen = 'home' | 'image-editor' | 'video-editor' | 'filters' | 'done' | 'map' | 'drive' | 'ai-studio';

export type MediaKind = 'image' | 'video';

export type AspectRatioKey = 'free' | '1:1' | '4:5' | '9:16' | '16:9';

export type ImageOutputFormat = 'image/jpeg' | 'image/webp' | 'image/png';

export interface GeoTagLocation {
  lat: number;
  lng: number;
  /** User-provided or filename-derived label (never cached third-party Places metadata) */
  label: string;
  /** Optional Google Place ID (safe to store for future lookup) */
  placeId?: string;
  savedAt: number;
}

export interface AdjustValues {
  brightness: number; // -50 .. +50
  contrast: number;   // -50 .. +50
  saturation: number; // -50 .. +50
  warmth: number;     // -50 .. +50
}

export interface CropRect {
  x: number; // normalized 0..1
  y: number;
  w: number;
  h: number;
}

export interface FilterPreset {
  id: string;
  name: string;
  group: 'core' | 'cinema';
  description: string;
  cssFilter: string;
  /** 4x5 row-major RGBA ColorMatrix matching Android ColorMatrix math */
  matrix: number[];
}

export interface RecentExport {
  id: string;
  filename: string;
  kind: MediaKind;
  thumbnail: string;
  beforeBytes: number;
  afterBytes: number;
  beforeMeta: string;
  afterMeta: string;
  filterName: string;
  filterIntensity: number;
  createdAt: number;
  downloadUrl?: string;
  mimeType?: string;
  isSample?: boolean;
  geoTag?: GeoTagLocation;
  driveFileId?: string;
}

export interface ActiveImageMedia {
  url: string;
  filename: string;
  width: number;
  height: number;
  bytes: number;
  isSample: boolean;
}

export interface ActiveVideoMedia {
  url: string | null; // null uses animated sample scene based on posterUrl
  posterUrl: string;
  filename: string;
  width: number;
  height: number;
  fps: number;
  duration: number;
  bytes: number;
  isSample: boolean;
}

export const SAMPLE_IMAGES = {
  atrium: '/src/assets/images/arch_concrete_sample_1797711560833.jpg',
  bridge: '/src/assets/images/urban_bridge_video_1797711560057.jpg',
  headphones: '/src/assets/images/studio_product_thumb_1797711560986.jpg',
} as const;
