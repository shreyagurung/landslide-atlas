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

      {/* Map actions */}
      {!showSearch && (
        <div className="absolute bottom-9 left-2.5 right-2.5 sm:left-auto sm:right-4 sm:bottom-12 z-10 flex gap-2">
          <button
            type="button"
            onClick={() => setShowSearch(true)}
            className="flex-1 sm:flex-none bg-white/95 backdrop-blur border border-black/10 rounded-md px-3 py-2.5 sm:py-2 text-xs text-ink shadow-md font-medium"
          >
            Find landslides nearby
          </button>

          <button
            type="button"
            onClick={reset}
            className="bg-white/95 backdrop-blur border border-black/10 rounded-md px-3.5 py-2.5 sm:py-2 text-xs text-ink shadow-md font-medium"
          >
            Reset
          </button>
        </div>
      )}

      {/* Locality search (compact bottom sheet on mobile, floating card on desktop) */}
      {showSearch && (
        <div
          className="
            absolute z-30
            bottom-2 left-2 right-2
            sm:bottom-auto sm:top-4 sm:left-auto sm:right-4 sm:w-[320px]
            max-h-[46%] sm:max-h-[75%]
            overflow-y-auto
            bg-white/95 backdrop-blur
            border border-black/10
            shadow-lg rounded-lg
            p-2.5
          "
        >
          {/* Header + compact mode toggle in one row */}
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-semibold text-ink mr-auto">
              Nearby search
            </h3>

            <div className="inline-flex p-0.5 bg-[#f1f3f2] rounded">
              <button
                type="button"
                onClick={() => setSearchMode('place')}
                className={`px-2 py-1 rounded text-[11px] ${
                  searchMode === 'place'
                    ? 'bg-white text-ink shadow-sm font-medium'
                    : 'text-ink-muted'
                }`}
              >
                Place
              </button>
              <button
                type="button"
                onClick={() => setSearchMode('coordinates')}
                className={`px-2 py-1 rounded text-[11px] ${
                  searchMode === 'coordinates'
                    ? 'bg-white text-ink shadow-sm font-medium'
                    : 'text-ink-muted'
                }`}
              >
                Lat/Lon
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowSearch(false)}
              aria-label="Close search"
              className="w-6 h-6 flex items-center justify-center text-sm text-ink-muted hover:text-ink"
            >
              ✕
            </button>
          </div>

          {/* Inline search form */}
          {searchMode === 'place' ? (
            <div className="flex gap-1.5 mt-2">
              <input
                value={place}
                onChange={(event) => setPlace(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void geocode();
                }}
                placeholder="Town, village, or tap map…"
                className="flex-1 min-w-0 border border-black/15 rounded px-2.5 py-1.5 text-xs bg-white"
              />
              <button
                type="button"
                onClick={() => void geocode()}
                disabled={geocoding || !clean(place)}
                className="shrink-0 bg-ink text-white rounded px-3 py-1.5 text-xs font-medium disabled:opacity-50"
              >
                {geocoding ? '…' : 'Go'}
              </button>
            </div>
          ) : (
            <div className="flex items-end gap-1.5 mt-2">
              <input
                inputMode="decimal"
                aria-label="Latitude"
                value={latitude}
                onChange={(event) => setLatitude(event.target.value)}
                placeholder="Lat (27.06)"
                className="flex-1 min-w-0 border border-black/15 rounded px-2 py-1.5 text-xs bg-white"
              />
              <input
                inputMode="decimal"
                aria-label="Longitude"
                value={longitude}
                onChange={(event) => setLongitude(event.target.value)}
                placeholder="Lon (88.47)"
                className="flex-1 min-w-0 border border-black/15 rounded px-2 py-1.5 text-xs bg-white"
              />
              <button
                type="button"
                onClick={runCoordinateSearch}
                className="shrink-0 bg-ink text-white rounded px-3 py-1.5 text-xs font-medium"
              >
                Go
              </button>
            </div>
          )}

          {!location && (
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <p className="text-[10px] text-ink-muted leading-tight">
                Or tap the map to drop a pin.
              </p>
              <button
                type="button"
                onClick={useCurrentLocation}
                disabled={locating}
                className="shrink-0 text-[10px] font-medium text-ink underline underline-offset-2 disabled:opacity-50"
              >
                {locating ? 'Locating…' : 'Use my location'}
              </button>
            </div>
          )}

          {/* Selected location + pill radius selector */}
          {location && (
            <div className="mt-2 pt-2 border-t border-black/10 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="font-mono text-ink truncate">
                  {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setLocation(null);
                    setResults([]);
                    setSearchError('');
                    adapterRef.current?.clearSearchResults();
                  }}
                  className="text-ink-muted underline shrink-0"
                >
                  Clear pin
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="flex gap-1 mr-auto">
                  {RADIUS_OPTIONS.map((km) => (
                    <button
                      key={km}
                      type="button"
                      onClick={() => setRadiusKm(km)}
                      className={`px-2 py-1 rounded text-[11px] border ${
                        radiusKm === km
                          ? 'bg-ink text-white border-ink'
                          : 'bg-white text-ink border-black/15'
                      }`}
                    >
                      {km} km
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={findNearby}
                  disabled={searching}
                  className="shrink-0 bg-ink text-white rounded px-3 py-1.5 text-[11px] font-medium disabled:opacity-50"
                >
                  {searching ? '…' : 'Search area'}
                </button>
              </div>
            </div>
          )}

          {searchError && (
            <p className="mt-2 text-[11px] text-red-700">{searchError}</p>
          )}

          {results.length > 0 && (
            <div className="mt-2 border-t border-black/10 pt-2">
              <div className="text-[11px] font-semibold text-ink mb-1">
                Nearest mapped polygons ({results.length})
              </div>
              {results.map((result, index) => (
                <div
                  key={`${result.datasetId}-${result.id}`}
                  className="py-1.5 border-b border-black/10 last:border-b-0"
                >
                  <div className="flex justify-between gap-2 text-xs">
                    <span className="font-medium text-ink truncate">
                      {index + 1}. {String(result.properties.landslide_ ?? 'Mapped polygon')}
                    </span>
                    <strong className="shrink-0">
                      {formatDistance(result.distanceMetres)}
                    </strong>
                  </div>
                  <p className="text-[10px] text-ink-muted mt-0.5 truncate">
                    {String(result.properties.district ?? 'District not recorded')}
                    {' · '}
                    {String(result.properties.material_t ?? 'Material not recorded')}
                    {' · '}
                    {String(result.properties.lulc ?? 'Land cover not recorded')}
                  </p>
                  {result.distanceMetres === 0 && (
                    <p className="text-[10px] text-red-700 mt-0.5">
                      Selected point intersects a mapped polygon.
                    </p>
                  )}
                </div>
              ))}
              <p className="text-[9px] text-ink-muted mt-1.5">
                Distance is to the nearest polygon edge; proximity is not a hazard assessment.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Current region and visible datasets */}
      <div className="hidden sm:block absolute bottom-4 left-4 z-10 bg-white/90 backdrop-blur border border-black/10 px-3 py-2 max-w-[min(320px,calc(100%-2rem))]">
        <div className="text-[10px] font-mono text-ink-muted">
          CURRENT REGION
        </div>

        <div className="text-sm font-medium text-ink mt-1">
          {regionInfo?.label}
        </div>

        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
          {visibleDatasets.map((dataset) => (
            <span
              key={dataset.id}
              className="flex items-center gap-1.5 text-[10px] text-ink-soft"
            >
              <span
                className="w-2 h-2 rounded-full"
                style={{ background: dataset.color }}
              />
              {dataset.name}
            </span>
          ))}
        </div>
      </div>

      <div
        className={`${
          showSearch ? 'hidden sm:block' : ''
        } absolute bottom-20 right-2.5 sm:bottom-4 sm:right-4 z-10 bg-white/85 px-2 py-1 text-[10px] font-mono text-ink-muted`}
      >
        Imagery © Esri
      </div>
    </div>
  );
}