import type { AtlasDatasetMeta, AtlasFeatureCollection, AtlasLayerId, AtlasRegionId, NearestLandslideResult, SearchLocation, SelectedAtlasFeature, ThematicField } from '../types/atlas';

export interface AtlasEngineCallbacks {
  onSelectFeature: (feature: SelectedAtlasFeature | null) => void;
  onMapLocationSelect?: (location: SearchLocation) => void;
}

export interface AtlasEngineOptions {
  datasetsMeta: AtlasDatasetMeta[];
  geoJsonSources: Partial<Record<AtlasLayerId, AtlasFeatureCollection>>;
  visibility: Record<AtlasLayerId, boolean>;
  callbacks: AtlasEngineCallbacks;
}

export interface AtlasMapEngine {
  readonly engineId: 'placeholder' | 'cesium';
  mount(container: HTMLElement): void;
  setVisibility(visibility: Record<AtlasLayerId, boolean>): void;
  setRegion(regionId: AtlasRegionId): Promise<void>;
  setThematicField(field: ThematicField, category?: string): void;
  findNearest(location: SearchLocation, radiusKm: number, limit?: number): NearestLandslideResult[];
  showSearchResults(location: SearchLocation, results: NearestLandslideResult[]): void;
  clearSearchResults(): void;
  setSelectedFeatureId(id: string | null): void;
  resetView(): void;
  resize(): void;
  dispose(): void;
}
