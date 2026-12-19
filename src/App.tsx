import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  SAMPLE_IMAGES,
  type ActiveImageMedia,
  type ActiveVideoMedia,
  type AdjustValues,
  type AppScreen,
  type AspectRatioKey,
  type CropRect,
  type FilterPreset,
  type GeoTagLocation,
  type ImageOutputFormat,
  type MediaKind,
  type RecentExport,
} from './types';
import { DEFAULT_ADJUST, getPresetById } from './lib/filters';
import {
  loadProPreviewPreference,
  loadRecentExports,
  loadThemePreference,
  saveProPreviewPreference,
  saveRecentExports,
  saveThemePreference,
} from './lib/storage';
import { LanguageProvider, useI18n } from './lib/i18n';
import type { GradeSuggestion } from './lib/aiValidation';
import {
  buildExportFilename,
  computeCropRectForRatio,
  exportCroppedImage,
  formatExtension,
} from './lib/mediaExport';
import { HomeScreen } from './components/HomeScreen';
import { ImageEditorScreen } from './components/ImageEditorScreen';
import { VideoEditorScreen } from './components/VideoEditorScreen';
import { FilterEditorScreen } from './components/FilterEditorScreen';
import { DoneExportScreen } from './components/DoneExportScreen';
import { LocationMapScreen } from './components/LocationMapScreen';
import { GoogleDriveScreen } from './components/GoogleDriveScreen';
import { AiStudioScreen } from './components/AiStudioScreen';
import { ProUpgradeModal } from './components/ProUpgradeModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  clearCachedAccessToken,
  googleSignIn,
  initAuth,
  logout,
  testConnection,
} from './lib/firebase';
import {
  saveCloudExport,
  saveUserThemePreference,
  updateCloudExportGeoTag,
} from './lib/firestoreExports';
import { DriveAuthError, uploadFileToDrive } from './lib/googleDrive';

const DEFAULT_IMAGE: ActiveImageMedia = {
  url: SAMPLE_IMAGES.atrium,
  filename: 'atrium_facade.jpg',
  width: 896,
  height: 1200,
  bytes: 245760,
  isSample: true,
};

const DEFAULT_VIDEO: ActiveVideoMedia = {
  url: null,
  posterUrl: SAMPLE_IMAGES.bridge,
  filename: 'bridge_dusk.mp4',
  width: 1920,
  height: 1080,
  fps: 60,
  duration: 30,
  bytes: 42991616,
  isSample: true,
};

export default function App() {
  return (
    <LanguageProvider>
      <AppInner />
    </LanguageProvider>
  );
}

function AppInner() {
  const { t } = useI18n();
  const [theme, setTheme] = useState<'dark' | 'light'>(() => loadThemePreference());
  const [screen, setScreen] = useState<AppScreen>('home');
  const [filterReturnScreen, setFilterReturnScreen] = useState<AppScreen>('home');
  const [mapFocusExportId, setMapFocusExportId] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [isProPreview, setIsProPreview] = useState<boolean>(() => loadProPreviewPreference());
  const [proModalOpen, setProModalOpen] = useState<boolean>(false);

  // Shared Firebase Auth & Google Drive in-memory access token state
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [driveAccessToken, setDriveAccessToken] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [recentExports, setRecentExports] = useState<RecentExport[]>(() => loadRecentExports());
  const [activeExport, setActiveExport] = useState<RecentExport | null>(null);

  // Listen for Google Maps Platform quota/auth events from main.tsx or API hooks
  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Validate Firestore connectivity and initialize Firebase Auth state listener
  useEffect(() => {
    void testConnection();
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setAuthUser(signedInUser);
        setDriveAccessToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      (signedInUser) => {
        setAuthUser(signedInUser);
        setDriveAccessToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  const [imageMedia, setImageMedia] = useState<ActiveImageMedia>(DEFAULT_IMAGE);
  const [videoMedia, setVideoMedia] = useState<ActiveVideoMedia>(DEFAULT_VIDEO);
  const [filterMediaKind, setFilterMediaKind] = useState<MediaKind>('image');

  const [preset, setPreset] = useState<FilterPreset>(() => getPresetById('slate'));
  const [intensity, setIntensity] = useState<number>(0.75);
  const [adjust, setAdjust] = useState<AdjustValues>({
    ...DEFAULT_ADJUST,
    contrast: 12,
    saturation: -10,
  });

  // Lifted Image Editor state (preserved across Edit & Filters navigation)
  const [imageRatio, setImageRatio] = useState<AspectRatioKey>('4:5');
  const [imageRotation, setImageRotation] = useState<number>(0);
  const [imageFlipH, setImageFlipH] = useState<boolean>(false);
  const [imageFlipV, setImageFlipV] = useState<boolean>(false);
  const [imageCrop, setImageCrop] = useState<CropRect>(() =>
    computeCropRectForRatio('4:5', DEFAULT_IMAGE.width / DEFAULT_IMAGE.height)
  );
  const [quality, setQuality] = useState<number>(88);
  const [format, setFormat] = useState<ImageOutputFormat>('image/jpeg');

  // Lifted Video Editor state (preserved across Edit & Filters navigation)
  const [videoRatio, setVideoRatio] = useState<AspectRatioKey>('16:9');
  const [videoTrimStart, setVideoTrimStart] = useState<number>(4.2);
  const [videoTrimEnd, setVideoTrimEnd] = useState<number>(18.8);
  const [videoMuted, setVideoMuted] = useState<boolean>(false);

  // Measure actual dimensions & byte size of bundled sample image on boot
  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || DEFAULT_IMAGE.width;
      const h = img.naturalHeight || DEFAULT_IMAGE.height;
      fetch(SAMPLE_IMAGES.atrium)
        .then((r) => r.blob())
        .then((blob) => {
          if (cancelled) return;
          setImageMedia((prev) =>
            prev.isSample
              ? { ...prev, width: w, height: h, bytes: blob.size || prev.bytes }
              : prev
          );
          setImageCrop(computeCropRectForRatio('4:5', w / h));
        })
        .catch(() => {
          if (cancelled) return;
          setImageMedia((prev) => (prev.isSample ? { ...prev, width: w, height: h } : prev));
        });
    };
    img.src = SAMPLE_IMAGES.atrium;
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    saveThemePreference(theme);
    if (authUser && !needsAuth) {
      void saveUserThemePreference(authUser.uid, theme).catch(() => undefined);
    }
  }, [theme, authUser, needsAuth]);

  useEffect(() => {
    saveRecentExports(recentExports);
  }, [recentExports]);

  useEffect(() => {
    saveProPreviewPreference(isProPreview);
  }, [isProPreview]);

  const handleApplyAiGrade = (suggestion: GradeSuggestion) => {
    setPreset(getPresetById(suggestion.presetId));
    setIntensity(Math.max(0, Math.min(1, suggestion.intensity / 100)));
    setAdjust({
      brightness: suggestion.brightness,
      contrast: suggestion.contrast,
      saturation: suggestion.saturation,
      warmth: suggestion.warmth,
    });
    setFilterMediaKind('image');
    setFilterReturnScreen('ai-studio');
    setScreen('filters');
  };

  const loadImageFile = (file: File) => {
    const url = URL.createObjectURL(file);
    setImageRotation(0);
    setImageFlipH(false);
    setImageFlipV(false);
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || 1200;
      const h = img.naturalHeight || 1600;
      setImageMedia({
        url,
        filename: file.name,
        width: w,
        height: h,
        bytes: file.size || 1024 * 500,
        isSample: false,
      });
      setImageCrop(computeCropRectForRatio(imageRatio, w / h));
    };
    img.onerror = () => {
      setImageMedia({
        url,
        filename: file.name,
        width: 1200,
        height: 1600,
        bytes: file.size || 1024 * 500,
        isSample: false,
      });
    };
    img.src = url;
  };

  const loadVideoFile = (file: File) => {
    const url = URL.createObjectURL(file);
    setVideoMuted(false);
    const v = document.createElement('video');
    v.preload = 'metadata';
    v.onloadedmetadata = () => {
      const dur = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 15;
      setVideoMedia({
        url,
        posterUrl: SAMPLE_IMAGES.bridge,
        filename: file.name,
        width: v.videoWidth || 1920,
        height: v.videoHeight || 1080,
        fps: 30,
        duration: dur,
        bytes: file.size || 1024 * 1024 * 8,
        isSample: false,
      });
      setVideoTrimStart(0);
      setVideoTrimEnd(dur);
    };
    v.onerror = () => {
      setVideoMedia({
        url,
        posterUrl: SAMPLE_IMAGES.bridge,
        filename: file.name,
        width: 1920,
        height: 1080,
        fps: 30,
        duration: 15,
        bytes: file.size || 1024 * 1024 * 8,
        isSample: false,
      });
      setVideoTrimStart(0);
      setVideoTrimEnd(15);
    };
    v.src = url;
  };

  const handleOpenImageEditor = (file?: File) => {
    if (file) loadImageFile(file);
    setFilterMediaKind('image');
    setScreen('image-editor');
  };

  const handleOpenVideoEditor = (file?: File) => {
    if (file) loadVideoFile(file);
    setFilterMediaKind('video');
    setScreen('video-editor');
  };

  const handleOpenFilters = (file?: File, from: AppScreen = 'home') => {
    if (file) {
      if (file.type.startsWith('video/')) {
        loadVideoFile(file);
        setFilterMediaKind('video');
      } else {
        loadImageFile(file);
        setFilterMediaKind('image');
      }
    }
    setFilterReturnScreen(from);
    setScreen('filters');
  };

  const recordCompletedExport = (
    kind: MediaKind,
    payload: {
      filename: string;
      url: string;
      thumbnail: string;
      beforeBytes: number;
      afterBytes: number;
      beforeMeta: string;
      afterMeta: string;
      mimeType: string;
    }
  ) => {
    const entry: RecentExport = {
      id: `exp-${Date.now()}`,
      filename: payload.filename,
      kind,
      thumbnail: payload.thumbnail,
      beforeBytes: payload.beforeBytes,
      afterBytes: payload.afterBytes,
      beforeMeta: payload.beforeMeta,
      afterMeta: payload.afterMeta,
      filterName: preset.name,
      filterIntensity: Math.round(intensity * 100),
      createdAt: Date.now(),
      downloadUrl: payload.url,
      mimeType: payload.mimeType,
    };
    setActiveExport(entry);
    setRecentExports((prev) => [entry, ...prev].slice(0, 12));
    setScreen('done');
  };

  const handleFilterApplyOrSave = async () => {
    if (filterReturnScreen === 'image-editor' || filterReturnScreen === 'video-editor') {
      setScreen(filterReturnScreen);
      return;
    }

    // Export directly when opened from Home
    if (filterMediaKind === 'image') {
      try {
        const result = await exportCroppedImage({
          src: imageMedia.url,
          crop: { x: 0, y: 0, w: 1, h: 1 },
          rotationDeg: 0,
          flipH: false,
          flipV: false,
          quality,
          format,
          preset,
          intensity,
          adjust,
          naturalFallback: { width: imageMedia.width, height: imageMedia.height },
        });
        recordCompletedExport('image', {
          filename: buildExportFilename(
            imageMedia.filename,
            preset.id,
            formatExtension(format)
          ),
          url: result.url,
          thumbnail: result.thumbnailDataUrl,
          beforeBytes: imageMedia.bytes,
          afterBytes: result.bytes,
          beforeMeta: `${imageMedia.width} × ${imageMedia.height}`,
          afterMeta: `${result.width} × ${result.height}`,
          mimeType: result.mimeType,
        });
      } catch {
        setScreen('image-editor');
      }
    } else {
      setScreen('video-editor');
    }
  };

  const handleResetFilters = () => {
    setPreset(getPresetById('original'));
    setIntensity(1);
    setAdjust({ ...DEFAULT_ADJUST });
  };

  const handleDeleteExport = (id: string) => {
    setRecentExports((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      setAuthUser(result.user);
      setDriveAccessToken(result.accessToken);
      setNeedsAuth(false);
    } catch (err) {
      console.error('Google sign-in failed:', err);
      setAuthNotice('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    setAuthUser(null);
    setDriveAccessToken(null);
    setNeedsAuth(true);
  };

  const handleAuthExpired = () => {
    clearCachedAccessToken();
    setDriveAccessToken(null);
    setNeedsAuth(true);
    setAuthNotice('Your Google Drive session expired. Please sign in again.');
  };

  const handleAttachGeoTag = (exportId: string, geoTag: GeoTagLocation) => {
    setRecentExports((prev) =>
      prev.map((item) => (item.id === exportId ? { ...item, geoTag } : item))
    );
    setActiveExport((prev) => (prev && prev.id === exportId ? { ...prev, geoTag } : prev));
    if (authUser && !needsAuth) {
      void updateCloudExportGeoTag(authUser.uid, exportId, geoTag).catch(() => undefined);
    }
  };

  const handleRemoveGeoTag = (exportId: string) => {
    setRecentExports((prev) =>
      prev.map((item) => (item.id === exportId ? { ...item, geoTag: undefined } : item))
    );
    setActiveExport((prev) =>
      prev && prev.id === exportId ? { ...prev, geoTag: undefined } : prev
    );
  };

  const handleSaveExportToDrive = async (item: RecentExport) => {
    if (!driveAccessToken || !authUser) {
      setScreen('drive');
      return;
    }
    try {
      const srcUrl = item.downloadUrl || item.thumbnail;
      const resp = await fetch(srcUrl);
      const blob = await resp.blob();
      const mimeType = item.mimeType || blob.type || 'image/jpeg';
      const uploaded = await uploadFileToDrive(driveAccessToken, blob, item.filename, mimeType);
      setRecentExports((prev) =>
        prev.map((r) => (r.id === item.id ? { ...r, driveFileId: uploaded.id } : r))
      );
      setActiveExport((prev) =>
        prev && prev.id === item.id ? { ...prev, driveFileId: uploaded.id } : prev
      );
      await saveCloudExport(authUser.uid, { ...item, driveFileId: uploaded.id }, uploaded.id).catch(
        () => undefined
      );
    } catch (err) {
      if (err instanceof DriveAuthError) {
        handleAuthExpired();
        setScreen('drive');
      }
      throw err;
    }
  };

  const handleOpenMap = (exportId?: string) => {
    setMapFocusExportId(exportId ?? null);
    setScreen('map');
  };

  let screenContent = (
    <HomeScreen
      recentExports={recentExports}
      theme={theme}
      isProPreview={isProPreview}
      onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
      onOpenProModal={() => setProModalOpen(true)}
      onOpenImageEditor={handleOpenImageEditor}
      onOpenVideoEditor={handleOpenVideoEditor}
      onOpenFilters={(file) => handleOpenFilters(file, 'home')}
      onOpenAiStudio={() => setScreen('ai-studio')}
      onOpenMap={() => handleOpenMap()}
      onOpenDrive={() => setScreen('drive')}
      onSelectExport={(item) => {
        setActiveExport(item);
        setScreen('done');
      }}
      onDeleteExport={handleDeleteExport}
    />
  );

  if (screen === 'image-editor') {
    screenContent = (
      <ImageEditorScreen
        media={imageMedia}
        preset={preset}
        intensity={intensity}
        adjust={adjust}
        ratio={imageRatio}
        quality={quality}
        format={format}
        rotation={imageRotation}
        flipH={imageFlipH}
        flipV={imageFlipV}
        crop={imageCrop}
        onChangeRatio={setImageRatio}
        onChangeQuality={setQuality}
        onChangeFormat={setFormat}
        onChangeRotation={setImageRotation}
        onChangeFlipH={setImageFlipH}
        onChangeFlipV={setImageFlipV}
        onChangeCrop={setImageCrop}
        onReplaceImage={loadImageFile}
        onOpenFilters={() => handleOpenFilters(undefined, 'image-editor')}
        onBack={() => setScreen('home')}
        onExportComplete={(payload) => recordCompletedExport('image', payload)}
      />
    );
  } else if (screen === 'video-editor') {
    screenContent = (
      <VideoEditorScreen
        media={videoMedia}
        preset={preset}
        intensity={intensity}
        adjust={adjust}
        ratio={videoRatio}
        trimStart={videoTrimStart}
        trimEnd={videoTrimEnd}
        muted={videoMuted}
        onChangeRatio={setVideoRatio}
        onChangeTrimStart={setVideoTrimStart}
        onChangeTrimEnd={setVideoTrimEnd}
        onChangeMuted={setVideoMuted}
        onReplaceVideo={loadVideoFile}
        onOpenFilters={() => handleOpenFilters(undefined, 'video-editor')}
        onBack={() => setScreen('home')}
        onExportComplete={(payload) => recordCompletedExport('video', payload)}
      />
    );
  } else if (screen === 'filters') {
    const returnLabel =
      filterReturnScreen === 'image-editor' ||
      filterReturnScreen === 'video-editor' ||
      filterReturnScreen === 'ai-studio'
        ? t.apply
        : t.save;
    screenContent = (
      <FilterEditorScreen
        mediaKind={filterMediaKind}
        imageMedia={imageMedia}
        videoMedia={videoMedia}
        preset={preset}
        intensity={intensity}
        adjust={adjust}
        returnLabel={returnLabel}
        onChangeMediaKind={setFilterMediaKind}
        onChangePreset={setPreset}
        onChangeIntensity={setIntensity}
        onChangeAdjust={setAdjust}
        onReset={handleResetFilters}
        onOpenAiStudio={() => setScreen('ai-studio')}
        onBack={() => setScreen(filterReturnScreen)}
        onApplyAndSave={handleFilterApplyOrSave}
      />
    );
  } else if (screen === 'ai-studio') {
    screenContent = (
      <AiStudioScreen
        imageMedia={imageMedia}
        preset={preset}
        intensity={intensity}
        adjust={adjust}
        isProPreview={isProPreview}
        onOpenProModal={() => setProModalOpen(true)}
        onExitProPreview={() => setIsProPreview(false)}
        onReplaceImage={loadImageFile}
        onApplyGrade={handleApplyAiGrade}
        onBack={() => setScreen('home')}
      />
    );
  } else if (screen === 'done' && activeExport) {
    screenContent = (
      <DoneExportScreen
        exportItem={activeExport}
        onOpenMap={(id) => handleOpenMap(id)}
        onSaveToDrive={handleSaveExportToDrive}
        isDriveConnected={!needsAuth && Boolean(driveAccessToken)}
        onDone={() => setScreen('home')}
      />
    );
  } else if (screen === 'map') {
    screenContent = (
      <LocationMapScreen
        theme={theme}
        recentExports={recentExports}
        initialExportId={mapFocusExportId}
        onAttachGeoTag={handleAttachGeoTag}
        onRemoveGeoTag={handleRemoveGeoTag}
        onBack={() => setScreen('home')}
      />
    );
  } else if (screen === 'drive') {
    screenContent = (
      <GoogleDriveScreen
        isCheckingAuth={isCheckingAuth}
        needsAuth={needsAuth}
        user={authUser}
        accessToken={driveAccessToken}
        isSigningIn={isSigningIn}
        authNotice={authNotice}
        recentExports={recentExports}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
        onAuthExpired={handleAuthExpired}
        onImportImage={(file) => {
          loadImageFile(file);
          setFilterMediaKind('image');
          setScreen('image-editor');
        }}
        onImportVideo={(file) => {
          loadVideoFile(file);
          setFilterMediaKind('video');
          setScreen('video-editor');
        }}
        onBack={() => setScreen('home')}
      />
    );
  }

  return (
    <ErrorBoundary>
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      {screenContent}
      <ProUpgradeModal
        open={proModalOpen}
        isProPreview={isProPreview}
        onClose={() => setProModalOpen(false)}
        onActivatePreview={() => setIsProPreview(true)}
        onDeactivatePreview={() => setIsProPreview(false)}
      />
    </ErrorBoundary>
  );
}
