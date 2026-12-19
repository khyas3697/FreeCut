import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  ColorScheme,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
  type MapMouseEvent,
} from '@vis.gl/react-google-maps';
import {
  ArrowLeft,
  Check,
  LocateFixed,
  MapPin,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { GeoTagLocation, RecentExport } from '../types';
import {
  notifyIfQuotaError,
  useAutocompleteSuggestions,
} from '../hooks/useAutocompleteSuggestions';
import { useI18n } from '../lib/i18n';
import { SafeImage } from './SafeImage';

type MapTypeOption = 'roadmap' | 'satellite' | 'terrain';

interface DraftPin {
  lat: number;
  lng: number;
  placeId?: string;
  /** Session-only place display text from Places API (New); never persisted verbatim */
  sessionTitle?: string;
  sessionAddress?: string;
}

interface LocationMapScreenProps {
  theme: 'dark' | 'light';
  recentExports: RecentExport[];
  initialExportId?: string | null;
  onAttachGeoTag: (exportId: string, geoTag: GeoTagLocation) => void;
  onRemoveGeoTag: (exportId: string) => void;
  onBack: () => void;
}

const DEFAULT_CENTER = { lat: 20, lng: 0 };
const DEFAULT_ZOOM = 2;

const MAP_TYPES: { id: MapTypeOption; label: string }[] = [
  { id: 'roadmap', label: 'Map' },
  { id: 'satellite', label: 'Satellite' },
  { id: 'terrain', label: 'Terrain' },
];

function formatCoords(lat: number, lng: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lngDir = lng >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lng).toFixed(4)}° ${lngDir}`;
}

/** Marker for an existing saved export geotag with an anchored InfoWindow. */
function SavedExportMarker({
  item,
  isSelected,
  onSelect,
  onRemove,
}: {
  item: RecentExport;
  isSelected: boolean;
  onSelect: (id: string | null) => void;
  onRemove: (id: string) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const tag = item.geoTag;
  if (!tag) return null;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: tag.lat, lng: tag.lng }}
        title={tag.label || item.filename}
        onClick={() => onSelect(isSelected ? null : item.id)}
      >
        <Pin
          background={isSelected ? '#3B6BFF' : '#96B2FF'}
          borderColor={isSelected ? '#FFFFFF' : '#19223B'}
          glyphColor="#0E1018"
          scale={isSelected ? 1.15 : 0.95}
        />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={260}
          onCloseClick={() => onSelect(null)}
        >
          <div className="p-1 text-slate-900 flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <img
                src={item.thumbnail}
                alt={item.filename}
                className="w-9 h-9 rounded-md object-cover shrink-0"
              />
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">{tag.label}</p>
                <p className="text-[11px] text-slate-600 truncate">{item.filename}</p>
              </div>
            </div>
            <p className="text-[11px] font-mono text-slate-600">
              {formatCoords(tag.lat, tag.lng)}
            </p>
            <button
              type="button"
              onClick={() => {
                onRemove(item.id);
                onSelect(null);
              }}
              className="self-start text-[11px] font-medium text-rose-600 hover:underline cursor-pointer"
            >
              Remove pin
            </button>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

/** Active draft pin marker with anchored InfoWindow. */
function DraftPinMarker({
  draft,
  open,
  onToggle,
}: {
  draft: DraftPin;
  open: boolean;
  onToggle: (next: boolean) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: draft.lat, lng: draft.lng }}
        title={draft.sessionTitle || 'Selected location'}
        onClick={() => onToggle(!open)}
      >
        <Pin
          background="#18E09B"
          borderColor="#093B2A"
          glyphColor="#093B2A"
          scale={1.15}
        />
      </AdvancedMarker>

      {open && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={260}
          onCloseClick={() => onToggle(false)}
        >
          <div className="p-1 text-slate-900 flex flex-col gap-1">
            <p className="text-xs font-semibold">
              {draft.sessionTitle || 'Dropped pin'}
            </p>
            {draft.sessionAddress && (
              <p className="text-[11px] text-slate-600 leading-snug">
                {draft.sessionAddress}
              </p>
            )}
            <p className="text-[11px] font-mono text-slate-600">
              {formatCoords(draft.lat, draft.lng)}
            </p>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

/** Inner map workspace rendered inside APIProvider context. */
function LocationMapWorkspace({
  theme,
  recentExports,
  initialExportId,
  onAttachGeoTag,
  onRemoveGeoTag,
  onBack,
}: LocationMapScreenProps) {
  const { dir, t } = useI18n();
  const map = useMap();
  const placesLib = useMapsLibrary('places');

  const [mapType, setMapType] = useState<MapTypeOption>('roadmap');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [placeFetchError, setPlaceFetchError] = useState<string | null>(null);
  const [geoStatus, setGeoStatus] = useState<'idle' | 'locating' | 'error'>('idle');
  const [geoError, setGeoError] = useState<string | null>(null);

  const [draftPin, setDraftPin] = useState<DraftPin | null>(null);
  const [draftInfoOpen, setDraftInfoOpen] = useState(false);
  const [shootLabel, setShootLabel] = useState('');
  const [selectedExportId, setSelectedExportId] = useState<string>(
    initialExportId || recentExports[0]?.id || ''
  );
  const [activeMarkerId, setActiveMarkerId] = useState<string | null>(null);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  const { suggestions, isLoading, error: acError, retry, resetSession } =
    useAutocompleteSuggestions(searchQuery);

  const taggedExports = recentExports.filter((item) => Boolean(item.geoTag));

  // If opened from a specific export that already has a pin, focus it once map loads
  useEffect(() => {
    if (!map || !initialExportId) return;
    const match = recentExports.find((r) => r.id === initialExportId);
    if (match?.geoTag) {
      map.panTo({ lat: match.geoTag.lat, lng: match.geoTag.lng });
      map.setZoom(12);
      setActiveMarkerId(match.id);
    }
  }, [map, initialExportId, recentExports]);

  const handleSearchInput = (e: FormEvent<HTMLInputElement>) => {
    setSearchQuery(e.currentTarget.value);
    setSearchOpen(true);
    setPlaceFetchError(null);
  };

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      const place = suggestion.placePrediction.toPlace();
      setPlaceFetchError(null);
      setSearchOpen(false);

      try {
        await place.fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location', 'viewport'],
        });

        const loc = place.location;
        if (loc) {
          const lat = loc.lat();
          const lng = loc.lng();
          const name = place.displayName || suggestion.placePrediction.text.text;
          setDraftPin({
            lat,
            lng,
            placeId: place.id,
            sessionTitle: name,
            sessionAddress: place.formattedAddress ?? undefined,
          });
          setDraftInfoOpen(true);
          setActiveMarkerId(null);
          if (!shootLabel.trim()) {
            setShootLabel(name.slice(0, 60));
          }
          if (map) {
            if (place.viewport) {
              map.fitBounds(place.viewport);
            } else {
              map.panTo({ lat, lng });
              map.setZoom(14);
            }
          }
        }
        setSearchQuery('');
        resetSession();
      } catch (err: unknown) {
        notifyIfQuotaError(err);
        setPlaceFetchError('Unable to load place details. Please try again.');
        console.error('Place detail fetch halted:', err);
      }
    },
    [placesLib, map, resetSession, shootLabel]
  );

  const handleMapClick = (event: MapMouseEvent) => {
    const ll = event.detail.latLng;
    if (!ll) return;
    setSearchOpen(false);
    setActiveMarkerId(null);
    setDraftPin({
      lat: ll.lat,
      lng: ll.lng,
    });
    setDraftInfoOpen(true);
  };

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('error');
      setGeoError('Geolocation is not supported by this browser.');
      return;
    }
    setGeoStatus('locating');
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude: lat, longitude: lng } = pos.coords;
        setGeoStatus('idle');
        setDraftPin({
          lat,
          lng,
          sessionTitle: 'Current device location',
        });
        setDraftInfoOpen(true);
        setActiveMarkerId(null);
        if (map) {
          map.panTo({ lat, lng });
          map.setZoom(13);
        }
      },
      () => {
        setGeoStatus('error');
        setGeoError('Location permission denied. Search or click the map instead.');
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleSaveTag = () => {
    if (!draftPin || !selectedExportId) return;
    const targetExport = recentExports.find((r) => r.id === selectedExportId);
    const label =
      shootLabel.trim() ||
      (targetExport ? targetExport.filename.replace(/\.[^.]+$/, '') : 'Pinned location');

    onAttachGeoTag(selectedExportId, {
      lat: draftPin.lat,
      lng: draftPin.lng,
      label,
      placeId: draftPin.placeId,
      savedAt: Date.now(),
    });

    setSavedToast(`Pinned to ${targetExport?.filename ?? 'export'}`);
    setDraftPin(null);
    setDraftInfoOpen(false);
    setShootLabel('');
    setActiveMarkerId(selectedExportId);
    window.setTimeout(() => setSavedToast(null), 2400);
  };

  const handleFocusExport = (item: RecentExport) => {
    if (!item.geoTag) return;
    setActiveMarkerId(item.id);
    setDraftInfoOpen(false);
    if (map) {
      map.panTo({ lat: item.geoTag.lat, lng: item.geoTag.lng });
      map.setZoom(13);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col bg-light-surface dark:bg-dark-surface">
      {/* Header */}
      <header className="w-full max-w-6xl mx-auto flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 px-4 sm:px-6 py-3 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label={t.backHome}
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface transition-colors duration-150 hover:bg-light-surface-container-highest dark:hover:bg-dark-surface-container-highest shrink-0 cursor-pointer"
          >
            <ArrowLeft className={`w-5 h-5 ${dir === 'rtl' ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          <div className="flex flex-col min-w-0">
            <span className="font-title text-base font-semibold text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
              {t.locationMapTitle}
            </span>
            <span className="font-mono text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums whitespace-nowrap">
              {taggedExports.length} pinned {taggedExports.length === 1 ? 'export' : 'exports'}
            </span>
          </div>
        </div>

        {/* Map Type Switcher */}
        <div
          className="inline-flex items-center rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high p-1 gap-0.5 shrink-0 w-full sm:w-auto justify-between sm:justify-start"
          role="group"
          aria-label="Map style"
        >
          {MAP_TYPES.map((mt) => {
            const active = mapType === mt.id;
            return (
              <button
                key={mt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setMapType(mt.id)}
                className={`flex-1 sm:flex-none px-3 py-1.5 rounded-full text-xs font-medium transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                {mt.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Split Layout: Map Canvas + Inspector Sidebar */}
      <div className="flex-1 w-full max-w-6xl mx-auto flex flex-col lg:grid lg:grid-cols-[1fr_360px] lg:gap-6 px-4 sm:px-6 pb-6 gap-4 min-h-0">
        {/* Map Stage — explicit CSS height prevents CF2 0x0 collapse and preserves attribution visibility */}
        <main className="relative w-full h-[420px] sm:h-[480px] lg:h-[calc(100vh-108px)] shrink-0 lg:shrink rounded-2xl overflow-hidden border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest">
          <GoogleMap
            mapId="DEMO_MAP_ID"
            defaultCenter={DEFAULT_CENTER}
            defaultZoom={DEFAULT_ZOOM}
            mapTypeId={mapType}
            colorScheme={theme === 'dark' ? ColorScheme.DARK : ColorScheme.LIGHT}
            gestureHandling="greedy"
            disableDefaultUI={false}
            streetViewControl={false}
            mapTypeControl={false}
            fullscreenControl={false}
            internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
            onClick={handleMapClick}
            className="w-full h-full"
          >
            {taggedExports.map((item) => (
              <SavedExportMarker
                key={item.id}
                item={item}
                isSelected={activeMarkerId === item.id}
                onSelect={setActiveMarkerId}
                onRemove={onRemoveGeoTag}
              />
            ))}

            {draftPin && (
              <DraftPinMarker
                draft={draftPin}
                open={draftInfoOpen}
                onToggle={setDraftInfoOpen}
              />
            )}
          </GoogleMap>

          {/* Compact Search Overlay inside map top-left */}
          <div className="absolute top-3 left-3 right-3 sm:right-auto sm:w-[360px] z-10 flex flex-col gap-1.5">
            <div className="relative flex items-center">
              <Search
                className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant absolute left-3.5 z-10 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onInput={handleSearchInput}
                onFocus={() => setSearchOpen(true)}
                placeholder="Search a place or address..."
                aria-label="Search places"
                className="w-full min-h-[44px] pl-10 pr-10 rounded-full bg-light-surface-container/95 dark:bg-dark-surface-container/95 backdrop-blur-md border border-light-outline-variant dark:border-dark-outline-variant text-sm text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant/70 dark:placeholder:text-dark-on-surface-variant/70 shadow-sm focus:outline-none focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => {
                    setSearchQuery('');
                    resetSession();
                    setPlaceFetchError(null);
                  }}
                  className="absolute right-2.5 z-10 w-7 h-7 rounded-full inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {searchOpen && (isLoading || acError || placeFetchError || suggestions.length > 0) && (
              <div className="rounded-2xl bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant shadow-lg overflow-hidden max-h-64 overflow-y-auto">
                {isLoading && (
                  <p className="px-4 py-3 text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Searching places...
                  </p>
                )}

                {acError && (
                  <div
                    role="alert"
                    className="px-4 py-3 text-xs text-light-error dark:text-dark-error flex items-center justify-between gap-2"
                  >
                    <span>Search unavailable.</span>
                    <button
                      type="button"
                      onClick={retry}
                      className="underline font-medium cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {placeFetchError && (
                  <p role="alert" className="px-4 py-3 text-xs text-light-error dark:text-dark-error">
                    {placeFetchError}
                  </p>
                )}

                {!isLoading && !acError && suggestions.length > 0 && (
                  <ul role="listbox" aria-label="Place suggestions">
                    {suggestions.map((s) => {
                      const pred = s.placePrediction;
                      if (!pred) return null;
                      return (
                        <li key={pred.placeId || pred.text.text}>
                          <button
                            type="button"
                            onClick={() => {
                              void handleSelectSuggestion(s);
                            }}
                            className="w-full text-left px-4 py-2.5 flex items-start gap-2.5 text-xs text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors cursor-pointer"
                          >
                            <MapPin
                              className="w-3.5 h-3.5 mt-0.5 text-light-primary dark:text-dark-primary shrink-0"
                              aria-hidden="true"
                            />
                            <span className="leading-snug">{pred.text.text}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>
        </main>

        {/* Right / Bottom Inspector Panel */}
        <aside className="rounded-[28px] bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-4 sm:p-5 flex flex-col gap-5 lg:max-h-[calc(100vh-108px)] lg:overflow-y-auto">
          {/* Quick Action: Use My Location */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Pin a shoot location
              </span>
              <button
                type="button"
                onClick={handleUseMyLocation}
                disabled={geoStatus === 'locating'}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-light-primary dark:text-dark-primary hover:underline disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{geoStatus === 'locating' ? 'Locating...' : 'My location'}</span>
              </button>
            </div>
            {geoError && (
              <p role="alert" className="text-xs text-light-error dark:text-dark-error">
                {geoError}
              </p>
            )}
            <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant leading-relaxed">
              Search a place above or click anywhere on the map to drop a pin and link it to one of your local exports.
            </p>
          </div>

          {/* Active Draft Pin Card */}
          {draftPin && (
            <div className="rounded-2xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-primary dark:border-dark-primary p-4 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                    {draftPin.sessionTitle || 'Dropped pin'}
                  </p>
                  <p className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                    {formatCoords(draftPin.lat, draftPin.lng)}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Dismiss pin"
                  onClick={() => {
                    setDraftPin(null);
                    setDraftInfoOpen(false);
                  }}
                  className="w-7 h-7 rounded-full inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Location label
                </span>
                <input
                  type="text"
                  value={shootLabel}
                  onChange={(e) => setShootLabel(e.target.value)}
                  placeholder="e.g. Dusk bridge overlook"
                  maxLength={60}
                  className="min-h-[38px] rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-3 text-xs text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
                />
              </label>

              {recentExports.length > 0 && (
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Attach to export
                  </span>
                  <select
                    value={selectedExportId}
                    onChange={(e) => setSelectedExportId(e.target.value)}
                    className="min-h-[38px] rounded-xl bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant px-3 text-xs text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-light-primary dark:focus:ring-dark-primary"
                  >
                    {recentExports.map((exp) => (
                      <option key={exp.id} value={exp.id}>
                        {exp.filename}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <button
                type="button"
                onClick={handleSaveTag}
                disabled={!selectedExportId}
                className="w-full min-h-[40px] rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                <Check className="w-4 h-4" aria-hidden="true" />
                <span>Save pin to export</span>
              </button>
            </div>
          )}

          {savedToast && (
            <p className="text-xs font-medium text-emerald-700 dark:text-on-success-container">
              {savedToast}
            </p>
          )}

          {/* Pinned Exports List */}
          <div className="flex flex-col gap-2.5 flex-1">
            <span className="text-xs font-medium text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Pinned Exports
            </span>

            {taggedExports.length === 0 ? (
              <div className="rounded-2xl bg-light-surface-container-low dark:bg-dark-surface-container-low border border-light-outline-variant dark:border-dark-outline-variant p-4 text-center">
                <p className="text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No exports pinned yet. Drop a pin on the map to tag a shoot location.
                </p>
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {taggedExports.map((item) => {
                  const tag = item.geoTag!;
                  const isActive = activeMarkerId === item.id;
                  return (
                    <li
                      key={item.id}
                      className={`flex items-center justify-between gap-2 rounded-2xl border p-2.5 transition-colors ${
                        isActive
                          ? 'bg-light-surface-container-highest dark:bg-dark-surface-container-highest border-light-primary dark:border-dark-primary'
                          : 'bg-light-surface-container-low dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleFocusExport(item)}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <SafeImage
                          src={item.thumbnail}
                          alt={item.filename}
                          className="w-10 h-10 rounded-lg object-cover shrink-0"
                        />
                        <div className="flex flex-col min-w-0">
                          <span className="text-xs font-semibold text-light-on-surface dark:text-dark-on-surface truncate">
                            {tag.label}
                          </span>
                          <span className="font-mono text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate tabular-nums">
                            {formatCoords(tag.lat, tag.lng)}
                          </span>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveGeoTag(item.id)}
                        aria-label={`Remove location pin from ${item.filename}`}
                        className="w-8 h-8 rounded-full inline-flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <p className="text-[11px] text-light-on-surface-variant/80 dark:text-dark-on-surface-variant/80 leading-snug border-t border-light-outline-variant dark:border-dark-outline-variant pt-3">
            Interactive maps require an internet connection and are subject to Google Maps{' '}
            <a
              href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-light-on-surface dark:hover:text-dark-on-surface"
            >
              Terms
            </a>
            . Media files stay on your device.
          </p>
        </aside>
      </div>
    </div>
  );
}

export function LocationMapScreen(props: LocationMapScreenProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  if (!apiKey) {
    return (
      <div className="min-h-screen w-full flex flex-col bg-light-surface dark:bg-dark-surface">
        <header className="w-full max-w-4xl mx-auto flex items-center gap-3 px-4 sm:px-6 py-4">
          <button
            type="button"
            onClick={props.onBack}
            aria-label="Back to Home"
            className="inline-flex items-center justify-center w-11 h-11 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" aria-hidden="true" />
          </button>
          <span className="font-title text-base font-semibold text-light-on-surface dark:text-dark-on-surface">
            Location Map
          </span>
        </header>
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-md rounded-[28px] bg-light-surface-container dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant p-6 text-center flex flex-col items-center gap-3">
            <MapPin className="w-8 h-8 text-light-primary dark:text-dark-primary" aria-hidden="true" />
            <h1 className="font-headline text-lg font-semibold text-light-on-surface dark:text-dark-on-surface">
              Maps key not configured
            </h1>
            <p className="text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Enable Google Maps in your project settings to search places and pin shoot locations on your exports.
            </p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <APIProvider apiKey={apiKey} libraries={['places', 'marker']}>
      <LocationMapWorkspace {...props} />
    </APIProvider>
  );
}
