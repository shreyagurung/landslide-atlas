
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

  const [showSearch, setShowSearch] = useState(false);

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

      const matches = await response.json() as Array<{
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

      {/* Region selector and administrative boundary legend */}
      <div className="absolute top-4 left-4 z-10 w-[min(310px,calc(100%-2rem))] bg-white/95 backdrop-blur border border-black/10 shadow-sm p-3">
        <div className="text-[10px] font-mono text-ink-muted mb-2">
          EXPLORE REGION
        </div>

        <select
          value={activeRegion}
          onChange={(event) =>
            void changeRegion(event.target.value as AtlasRegionId)
          }
          disabled={isChangingRegion}
          className="w-full border border-black/15 bg-white px-3 py-2 text-sm text-ink"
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

        {isChangingRegion && (
          <p className="mt-1 text-[10px] text-forest">
            Loading region…
          </p>
        )}

        {/* Administrative boundary legend */}
        <div className="mt-3 border-t border-black/10 pt-2">
          <div className="text-[10px] font-mono text-ink-muted mb-2">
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
<div className="mt-4 pt-3 border-t border-black/10">
  <div className="text-[10px] font-mono text-ink-muted mb-3">
    LANDSLIDE CLASSIFICATION
  </div>

  {[
    { label: 'Slide', color: '#FF3B30' },
    { label: 'Debris flow', color: '#FFB000' },
    { label: 'Fall', color: '#00C8FF' },
    { label: 'Unclassified', color: '#A855F7' },
  ].map((item) => (
    <div
      key={item.label}
      className="flex items-center gap-2 mb-2 last:mb-0"
    >
      <span
        className="w-3 h-3 rounded-sm shrink-0"
        style={{ backgroundColor: item.color }}
      />
      <span className="text-[11px] text-ink">
        {item.label}
      </span>
    </div>
  ))}
</div>
      </div>

      {/* Map actions */}
      <div className="absolute bottom-12 right-4 z-10 flex gap-2">
        <button
          type="button"
          onClick={() => setShowSearch((value) => !value)}
          className="bg-white/95 border border-black/10 px-3 py-2 text-xs text-ink shadow-sm"
        >
          {showSearch ? 'Close locality tool' : 'Find landslides nearby'}
        </button>

        <button
          type="button"
          onClick={reset}
          className="bg-white/95 border border-black/10 px-3 py-2 text-xs text-ink shadow-sm"
        >
          Reset
        </button>
      </div>

      {/* Locality search */}
      {showSearch && (
        <div className="absolute top-4 right-4 z-20 mt-12 w-[min(350px,calc(100%-2rem))] max-h-[75%] overflow-y-auto bg-white/97 backdrop-blur border border-black/10 shadow-lg p-4">
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg text-ink">
              Find landslides near a place
            </h3>

            <button
              onClick={() => setShowSearch(false)}
              aria-label="Close search"
              className="text-sm text-ink-muted"
            >
              ✕
            </button>
          </div>

          <div className="flex gap-2 mt-3">
            <button
              onClick={() => setSearchMode('place')}
              className={`text-xs px-3 py-2 border ${
                searchMode === 'place'
                  ? 'bg-ink text-white border-ink'
                  : 'border-black/20'
              }`}
            >
              Search locality
            </button>

            <button
              onClick={() => setSearchMode('coordinates')}
              className={`text-xs px-3 py-2 border ${
                searchMode === 'coordinates'
                  ? 'bg-ink text-white border-ink'
                  : 'border-black/20'
              }`}
            >
              Coordinates
            </button>
          </div>

          {searchMode === 'place' ? (
            <>
              <input
                value={place}
                onChange={(event) => setPlace(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') void geocode();
                }}
                placeholder="Village, town or locality"
                className="w-full mt-3 border border-black/20 px-3 py-2 text-sm"
              />

              <button
                onClick={() => void geocode()}
                disabled={geocoding || !clean(place)}
                className="w-full mt-2 bg-ink text-white px-3 py-2 text-xs disabled:opacity-50"
              >
                {geocoding ? 'Searching…' : 'Find place'}
              </button>
            </>
          ) : (
            <div className="grid grid-cols-2 gap-2 mt-3">
              <label className="text-[11px] text-ink-soft">
                Latitude
                <input
                  value={latitude}
                  onChange={(event) => setLatitude(event.target.value)}
                  placeholder="27.0594"
                  className="w-full mt-1 border border-black/20 px-2 py-2 text-sm"
                />
              </label>

              <label className="text-[11px] text-ink-soft">
                Longitude
                <input
                  value={longitude}
                  onChange={(event) => setLongitude(event.target.value)}
                  placeholder="88.4695"
                  className="w-full mt-1 border border-black/20 px-2 py-2 text-sm"
                />
              </label>

              <button
                onClick={runCoordinateSearch}
                className="col-span-2 bg-ink text-white px-3 py-2 text-xs"
              >
                Use coordinates
              </button>
            </div>
          )}

          <p className="text-[10px] text-ink-muted mt-2">
            You can also click an empty point on the map to place a
            location pin. Place search uses OpenStreetMap Nominatim.
            Search is limited to visible polygons in the selected region.
          </p>

          {location && (
            <>
              <div className="mt-3 p-2 bg-[#f3f5f4] text-[11px] text-ink">
                <strong>Selected:</strong> {location.label}
                <br />
                {location.latitude.toFixed(6)},{' '}
                {location.longitude.toFixed(6)}
              </div>

              <label className="block mt-3 text-[11px] text-ink-soft">
                Search radius

                <select
                  value={radiusKm}
                  onChange={(event) =>
                    setRadiusKm(Number(event.target.value))
                  }
                  className="block w-full mt-1 border border-black/20 bg-white px-2 py-2 text-sm"
                >
                  {RADIUS_OPTIONS.map((km) => (
                    <option key={km} value={km}>
                      {km} km
                    </option>
                  ))}
                </select>
              </label>

              <button
                onClick={findNearby}
                disabled={searching}
                className="w-full mt-2 bg-ink text-white px-3 py-2 text-xs disabled:opacity-50"
              >
                {searching ? 'Measuring…' : 'Find nearest landslides'}
              </button>
            </>
          )}

          {searchError && (
            <p className="mt-3 text-xs text-red-700">
              {searchError}
            </p>
          )}

          {results.length > 0 && (
            <div className="mt-4 border-t border-black/10 pt-3">
              <div className="text-xs font-medium text-ink mb-2">
                Nearest mapped polygons
              </div>

              {results.map((result, index) => (
                <div
                  key={`${result.datasetId}-${result.id}`}
                  className="py-2 border-b border-black/10"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-ink">
                      {index + 1}.{' '}
                      {String(
                        result.properties.landslide_ ??
                          'Mapped polygon',
                      )}
                    </span>

                    <strong className="text-xs text-ink">
                      {formatDistance(result.distanceMetres)}
                    </strong>
                  </div>

                  <p className="text-[10px] text-ink-muted mt-1">
                    {String(
                      result.properties.district ??
                        'District not recorded',
                    )}
                    {' · '}
                    {String(
                      result.properties.material_t ??
                        'Material not recorded',
                    )}
                    {' · '}
                    {String(
                      result.properties.lulc ??
                        'Land cover not recorded',
                    )}
                  </p>

                  {result.distanceMetres === 0 && (
                    <p className="text-[10px] text-red-700 mt-1">
                      Selected point intersects a mapped polygon.
                    </p>
                  )}
                </div>
              ))}

              <p className="text-[10px] text-ink-muted mt-2">
                Distance is measured to the nearest polygon edge.
                Proximity is not a hazard or safety assessment.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Current region and visible datasets */}
      <div className="absolute bottom-4 left-4 z-10 bg-white/90 backdrop-blur border border-black/10 px-3 py-2 max-w-[min(320px,calc(100%-2rem))]">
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

      <div className="absolute bottom-4 right-4 z-10 bg-white/85 px-2 py-1 text-[10px] font-mono text-ink-muted">
        Imagery © Esri
      </div>
    </div>
  );
}
