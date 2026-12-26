import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import 'cesium/Build/Cesium/Widgets/widgets.css';

import type {
  AtlasDatasetMeta,
  AtlasLayerId,
  AtlasRegionId,
  NearestLandslideResult,
  SearchLocation,
  SelectedAtlasFeature,
} from '../../types/atlas';

import { CesiumAtlasAdapter } from '../../map/CesiumAtlasAdapter';

interface Props {
  datasets: AtlasDatasetMeta[];
  visibility: Record<AtlasLayerId, boolean>;
  selectedFeature: SelectedAtlasFeature | null;
  onSelectFeature: (feature: SelectedAtlasFeature | null) => void;
  onRegionChange: (region: AtlasRegionId) => void;
  resetVersion: number;
}

const REGIONS: Array<{
  id: AtlasRegionId;
  label: string;
  group: string;
}> = [
  { id: 'kalimpong', label: 'Kalimpong', group: 'West Bengal' },
  { id: 'darjeeling', label: 'Darjeeling', group: 'West Bengal' },
  { id: 'sikkim', label: 'Sikkim · all districts', group: 'Sikkim' },
  { id: 'north-sikkim', label: 'North Sikkim', group: 'Sikkim districts' },
  { id: 'south-sikkim', label: 'South Sikkim', group: 'Sikkim districts' },
  { id: 'east-sikkim', label: 'East Sikkim', group: 'Sikkim districts' },
  { id: 'west-sikkim', label: 'West Sikkim', group: 'Sikkim districts' },
];

const RADIUS_OPTIONS = [1, 5, 10, 20];

const clean = (value: string) => value.trim();

export function AtlasMapViewport({
  datasets,
  visibility,
  selectedFeature,
  onSelectFeature,
  onRegionChange,
  resetVersion,
}: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const adapterRef = useRef<CesiumAtlasAdapter | null>(null);

  const [activeRegion, setActiveRegion] =
    useState<AtlasRegionId>('kalimpong');

  const [isChangingRegion, setIsChangingRegion] = useState(false);

  const [searchMode, setSearchMode] =
    useState<'place' | 'coordinates'>('place');

  const [place, setPlace] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');

  const [radiusKm, setRadiusKm] = useState(5);

  const [location, setLocation] = useState<SearchLocation | null>(null);
  const [results, setResults] = useState<NearestLandslideResult[]>([]);

  const [searchError, setSearchError] = useState('');
  const [searching, setSearching] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [locating, setLocating] = useState(false);

  const [showSearch, setShowSearch] = useState(false);
  const [showLegend, setShowLegend] = useState(false);

  const regionInfo = REGIONS.find(
    (region) => region.id === activeRegion,
  );

  const visibleDatasets = useMemo(
    () =>
      datasets.filter(
        (dataset) =>
          visibility[dataset.id] &&
          dataset.id === 'kalimpong-inventory',
      ),
    [datasets, visibility],
  );

  // Mount the Cesium viewer once.
  useEffect(() => {
    if (!mountRef.current) return;

    const adapter = new CesiumAtlasAdapter({
      datasetsMeta: datasets,
      geoJsonSources: {},
      visibility,

      callbacks: {
        onSelectFeature,

        onMapLocationSelect: (selected) => {
          setLocation(selected);
          setLatitude(selected.latitude.toFixed(6));
          setLongitude(selected.longitude.toFixed(6));
          setSearchMode('coordinates');
          setShowSearch(true);
          setSearchError('');
          setResults([]);
        },
      },
    });

    adapterRef.current = adapter;
    adapter.mount(mountRef.current);

    return () => {
      adapter.dispose();
      adapterRef.current = null;
    };

    // Viewer is mounted once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep dataset visibility synchronised.
  useEffect(() => {
    adapterRef.current?.setVisibility(visibility);
  }, [visibility]);

  // Keep selected feature synchronised.
  useEffect(() => {
    adapterRef.current?.setSelectedFeatureId(
      selectedFeature?.id ?? null,
    );
  }, [selectedFeature]);

  // Reset the map when the workspace reset version changes.
  useEffect(() => {
    setActiveRegion('kalimpong');
    setLocation(null);
    setResults([]);
    setSearchError('');

    adapterRef.current?.clearSearchResults();

    void adapterRef.current?.setRegion('kalimpong');
  }, [resetVersion]);

  // Change the selected region and enable its inventory.
  const changeRegion = async (region: AtlasRegionId) => {
    if (region === activeRegion) return;

    setActiveRegion(region);
    onRegionChange(region);

    setIsChangingRegion(true);
    setResults([]);
    setLocation(null);
    setSearchError('');

    adapterRef.current?.clearSearchResults();
    onSelectFeature(null);

    try {
      await adapterRef.current?.setRegion(region);
    } finally {
      setIsChangingRegion(false);
    }
  };

  // Search for a locality using OpenStreetMap Nominatim.
  const geocode = async () => {
    if (!clean(place)) return;

    setGeocoding(true);
    setSearchError('');
    setResults([]);

    try {
      const url =
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=in&q=${encodeURIComponent(place + ', India')}`;

      const response = await fetch(url, {
        headers: { Accept: 'application/json' },
      });

      if (!response.ok) {
        throw new Error(
          'The place search service did not respond. Try coordinates or a map pin.',
        );
      }

      const matches = (await response.json()) as Array<{
        lat: string;
        lon: string;
        display_name: string;
      }>;

      if (!matches.length) {
        throw new Error(
          'No matching place found. Try a nearby town, village or coordinates.',
        );
      }

      const next: SearchLocation = {
        latitude: Number(matches[0].lat),
        longitude: Number(matches[0].lon),
        label: matches[0].display_name,
      };

      setLocation(next);
      setLatitude(next.latitude.toFixed(6));
      setLongitude(next.longitude.toFixed(6));

      adapterRef.current?.flyToLocation(next);
    } catch (error) {
      setSearchError(
        error instanceof Error
          ? error.message
          : 'Could not search for this place.',
      );
    } finally {
      setGeocoding(false);
    }
  };

  // Validate manually entered coordinates.
  const runCoordinateSearch = () => {
    const lat = Number(latitude);
    const lon = Number(longitude);

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lon) ||
      lat < -90 ||
      lat > 90 ||
      lon < -180 ||
      lon > 180
    ) {
      setSearchError(
        'Enter a valid latitude (−90 to 90) and longitude (−180 to 180).',
      );
      return;
    }

    const nextLocation: SearchLocation = {
      latitude: lat,
      longitude: lon,
      label: 'Entered coordinates',
    };

    setLocation(nextLocation);
    setResults([]);
    setSearchError('');

    adapterRef.current?.flyToLocation(nextLocation);
  };

  // Use the device's current location via browser geolocation.
  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setSearchError(
        'Location services are not supported by your browser.',
      );
      return;
    }

    setLocating(true);
    setSearchError('');
    setResults([]);

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextLocation: SearchLocation = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          label: 'Current location',
        };

        setLocation(nextLocation);
        setLatitude(nextLocation.latitude.toFixed(6));
        setLongitude(nextLocation.longitude.toFixed(6));
        setShowSearch(true);

        adapterRef.current?.flyToLocation(nextLocation);
        setLocating(false);
      },
      (error) => {
        const messages: Record<number, string> = {
          [error.PERMISSION_DENIED]:
            'Location permission was denied. Allow access in your browser settings or tap the map.',
          [error.POSITION_UNAVAILABLE]:
            'Could not determine your current location.',
          [error.TIMEOUT]:
            'Location request timed out. Try again or tap the map.',
        };

        setSearchError(
          messages[error.code] ?? 'Could not get your current location.',
        );
        setLocating(false);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 30000,
      },
    );
  };

  // Find the nearest visible landslide polygons.
  const findNearby = useCallback(() => {
    if (!location || !adapterRef.current) return;

    setSearching(true);
    setSearchError('');

    const found = adapterRef.current.findNearest(
      location,
      radiusKm,
      5,
    );

    setResults(found);

    adapterRef.current.showSearchResults(location, found);

    if (!found.length) {
      setSearchError(
        `No loaded, visible landslide polygons were found within ${radiusKm} km. Check that the regional inventory is switched on.`,
      );
    }

    setSearching(false);
  }, [location, radiusKm]);

  const reset = () => {
    adapterRef.current?.resetView();

    setResults([]);
    setLocation(null);
    setSearchError('');

    onSelectFeature(null);
  };

  const formatDistance = (metres: number) =>
    metres < 1000
      ? `${Math.round(metres)} m`
      : `${(metres / 1000).toFixed(2)} km`;

  return (
    <div
      className="relative flex-1 min-h-[500px] sm:min-h-[560px] lg:min-h-[calc(100vh-192px)] overflow-hidden bg-[#dce4e4]"
      role="region"
      aria-label={`Interactive 3D terrain map of ${regionInfo?.label}`}
    >
      <div ref={mountRef} className="absolute inset-0" />

      {/* Region selector and collapsible map legend */}
      <div className="absolute top-2.5 left-2.5 right-2.5 sm:top-3 sm:left-3 sm:right-auto z-10 sm:w-[310px] bg-white/95 backdrop-blur border border-black/10 shadow-md rounded-md px-2.5 py-2 sm:p-3">
        <div className="flex items-center gap-2">
          <div className="hidden sm:block text-[10px] font-mono text-ink-muted mr-auto">
            EXPLORE REGION
          </div>
          <select
            aria-label="Explore region"
            value={activeRegion}
            onChange={(event) =>
              void changeRegion(event.target.value as AtlasRegionId)
            }
            disabled={isChangingRegion}
            className="flex-1 sm:w-full border border-black/15 bg-white rounded px-2 py-1.5 sm:px-3 sm:py-2 text-xs sm:text-sm text-ink"
          >
            <optgroup label="West Bengal">
              {REGIONS.filter((region) => region.group === 'West Bengal').map(
                (region) => (
                  <option key={region.id} value={region.id}>
                    {region.label}
                  </option>
                ),
              )}
            </optgroup>

            <optgroup label="Sikkim">
              {REGIONS.filter((region) => region.group === 'Sikkim').map(
                (region) => (
                  <option key={region.id} value={region.id}>
                    {region.label}
                  </option>
                ),
              )}
            </optgroup>

            <optgroup label="Sikkim districts">
              {REGIONS.filter(
                (region) => region.group === 'Sikkim districts',
              ).map((region) => (
                <option key={region.id} value={region.id}>
                  {region.label}
                </option>
              ))}
            </optgroup>
          </select>

          <button
            type="button"
            onClick={() => setShowLegend((value) => !value)}
            aria-expanded={showLegend}
            className="sm:hidden shrink-0 px-2 py-1.5 text-[11px] font-medium text-ink border border-black/15 rounded bg-white"
          >
            {showLegend ? 'Hide' : 'Legend'}
          </button>
        </div>

        {isChangingRegion && (
          <p className="mt-1 text-[10px] text-forest">
            Loading region…
          </p>
        )}

        <div className={`${showLegend ? 'block' : 'hidden'} sm:block`}>
          {/* Administrative boundary legend */}
          <div className="mt-2.5 sm:mt-3 border-t border-black/10 pt-2">
            <div className="text-[10px] font-mono text-ink-muted mb-1.5 sm:mb-2">
              ADMINISTRATIVE BOUNDARIES
            </div>

            <div className="flex items-center gap-2 mb-1.5">
              <span
                className="block w-7 shrink-0"
                style={{
                  height: '4px',
                  backgroundColor: '#FFE600',
                  boxShadow: '0 0 2px rgba(0,0,0,0.5)',
                }}
              />
              <span className="text-[10px] text-ink">
                Selected district / region
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span
                className="block w-7 shrink-0"
                style={{
                  height: '2px',
                  backgroundColor: '#FFFFFF',
                  border: '1px solid rgba(0,0,0,0.35)',
                }}
              />
              <span className="text-[10px] text-ink">
                Other district boundaries
              </span>
            </div>
          </div>

          {/* Landslide classification legend */}
          <div className="mt-3 sm:mt-4 pt-2 sm:pt-3 border-t border-black/10">
            <div className="text-[10px] font-mono text-ink-muted mb-2">
              LANDSLIDE CLASSIFICATION
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-1 gap-1.5 sm:gap-2">
              {[
                { label: 'Slide', color: '#FF3B30' },
                { label: 'Debris flow', color: '#FFB000' },
                { label: 'Fall', color: '#00C8FF' },
                { label: 'Unclassified', color: '#A855F7' },
              ].map((item) => (
                <div key={item.label} className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 sm:w-3 sm:h-3 rounded-sm shrink-0"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="text-[11px] text-ink">
                    {item.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Compact 360° orbit & tilt pill */}
      <div
        className={`absolute right-2.5 sm:right-4 z-20 flex flex-col bg-white/90 backdrop-blur border border-black/10 rounded-full shadow-md overflow-hidden divide-y divide-black/10 ${
          showLegend ? 'hidden sm:flex' : ''
        } ${
          showSearch
            ? 'top-[62px] sm:top-auto sm:bottom-24'
            : 'bottom-28 sm:bottom-24'
        }`}
        aria-label="3D view controls"
      >
        <button
          type="button"
          onClick={() => adapterRef.current?.orbitCamera('left')}
          aria-label="Rotate view left"
          title="Rotate left"
          className="w-8 h-8 flex items-center justify-center text-sm text-ink hover:bg-black/5 active:bg-black/10"
        >
          ⟲
        </button>
        <button
          type="button"
          onClick={() => adapterRef.current?.orbitCamera('right')}
          aria-label="Rotate view right"
          title="Rotate right"
          className="w-8 h-8 flex items-center justify-center text-sm text-ink hover:bg-black/5 active:bg-black/10"
        >
          ⟳
        </button>
        <button
          type="button"
          onClick={() => adapterRef.current?.toggleTilt()}
          aria-label="Toggle 2D / 3D tilt"
          title="Toggle 2D / 3D tilt"
          className="w-8 h-8 flex items-center justify-center text-[10px] font-mono font-semibold text-ink hover:bg-black/5 active:bg-black/10"
        >
          3D
        </button>
      </div>

      {/* Compact map actions stay inside the map so the workspace frame cannot clip them. */}
      {!showSearch && (
        <div className="absolute bottom-2 left-2 right-12 sm:left-auto sm:right-4 sm:bottom-4 z-30 flex gap-2">
          <button
            type="button"
            onClick={() => setShowSearch(true)}
            className="min-w-0 flex-1 sm:flex-none bg-white/95 backdrop-blur border border-black/10 rounded-md px-3 py-2 text-xs text-ink shadow-md font-medium"
          >
            Find landslides nearby
          </button>
          <button
            type="button"
            onClick={reset}
            className="shrink-0 bg-white/95 backdrop-blur border border-black/10 rounded-md px-3 py-2 text-xs text-ink shadow-md font-medium"
          >
            Reset
          </button>
        </div>
      )}

      {showSearch && (
        <section
          aria-label="Search nearby landslides"
          className="absolute z-30 bottom-2 left-2 right-12 sm:bottom-auto sm:top-4 sm:left-auto sm:right-4 sm:w-[320px] max-h-[42%] sm:max-h-[75%] overflow-y-auto bg-white/95 backdrop-blur border border-black/10 shadow-2xl rounded-lg p-2.5 sm:p-3"
        >
          <div className="flex items-center justify-between gap-2 mb-2">
            <h2 className="text-xs font-semibold text-ink">Find landslides nearby</h2>
            <button type="button" onClick={() => setShowSearch(false)} aria-label="Close locality search" className="shrink-0 rounded px-2 py-1 text-xs text-ink-muted hover:bg-black/5">Close</button>
          </div>

          <div className="flex gap-1 mb-2" role="group" aria-label="Search method">
            <button type="button" onClick={() => setSearchMode('place')} aria-pressed={searchMode === 'place'} className={`rounded px-2 py-1 text-[11px] ${searchMode === 'place' ? 'bg-forest text-white' : 'bg-black/5 text-ink'}`}>Place</button>
            <button type="button" onClick={() => setSearchMode('coordinates')} aria-pressed={searchMode === 'coordinates'} className={`rounded px-2 py-1 text-[11px] ${searchMode === 'coordinates' ? 'bg-forest text-white' : 'bg-black/5 text-ink'}`}>Coordinates / pin</button>
          </div>

          {searchMode === 'place' ? (
            <form onSubmit={(event) => { event.preventDefault(); void geocode(); }} className="flex gap-1.5">
              <input value={place} onChange={(event) => setPlace(event.target.value)} placeholder="Town, village or locality" aria-label="Search locality" className="min-w-0 flex-1 rounded border border-black/15 px-2 py-1.5 text-xs" />
              <button type="submit" disabled={geocoding || !clean(place)} className="rounded bg-forest px-2.5 py-1.5 text-xs text-white disabled:opacity-50">{geocoding ? '…' : 'Search'}</button>
            </form>
          ) : (
            <div>
              <p className="mb-1.5 text-[10px] text-ink-muted">Click or tap a point on the map to drop a pin and fill in its coordinates.</p>
              <div className="grid grid-cols-[1fr_1fr_auto] gap-1.5">
                <input inputMode="decimal" value={latitude} onChange={(event) => setLatitude(event.target.value)} placeholder="Latitude" aria-label="Latitude" className="min-w-0 rounded border border-black/15 px-2 py-1.5 text-xs" />
                <input inputMode="decimal" value={longitude} onChange={(event) => setLongitude(event.target.value)} placeholder="Longitude" aria-label="Longitude" className="min-w-0 rounded border border-black/15 px-2 py-1.5 text-xs" />
                <button type="button" onClick={runCoordinateSearch} className="rounded bg-forest px-2 py-1.5 text-xs text-white">Go</button>
              </div>
            </div>
          )}

          <div className="mt-2 flex items-center justify-between gap-2">
            <button type="button" onClick={useCurrentLocation} disabled={locating} className="text-[11px] text-forest underline underline-offset-2 disabled:opacity-50">{locating ? 'Finding location…' : 'Use my location'}</button>
            <label className="flex items-center gap-1 text-[10px] text-ink-muted">Radius
              <select value={radiusKm} onChange={(event) => setRadiusKm(Number(event.target.value))} className="rounded border border-black/15 bg-white px-1 py-1 text-[11px] text-ink">
                {RADIUS_OPTIONS.map((radius) => <option key={radius} value={radius}>{radius} km</option>)}
              </select>
            </label>
          </div>

          {location && <p className="mt-1 truncate text-[10px] text-ink-muted" title={location.label}>{location.label}</p>}
          {location && <button type="button" onClick={findNearby} disabled={searching} className="mt-2 w-full rounded bg-rust px-2 py-1.5 text-xs font-medium text-white disabled:opacity-50">{searching ? 'Searching…' : `Find landslides within ${radiusKm} km`}</button>}
          {searchError && <p role="status" className="mt-2 text-[10px] leading-snug text-rust">{searchError}</p>}
          {results.length > 0 && <div className="mt-2 border-t border-black/10 pt-2"><p className="text-[10px] font-semibold text-ink">Nearest mapped landslides</p><ul className="mt-1 space-y-1">{results.map((result, index) => <li key={`${result.id}-${index}`} className="flex justify-between gap-2 text-[10px] text-ink-soft"><span className="truncate">{String(result.properties.gid ?? result.properties.SLIDE_NO ?? result.properties.OBJECTID ?? result.id)}</span><span className="shrink-0">{formatDistance(result.distanceMetres)}</span></li>)}</ul></div>}
        </section>
      )}
    </div>
  );
}
