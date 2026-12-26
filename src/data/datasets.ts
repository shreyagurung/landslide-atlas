
import type { AtlasFeatureCollection, AtlasLayerId } from '../types/atlas';

/**
 * Empty GeoJSON collections are retained only as optional fallback
 * structures for datasets that may need in-memory processing.
 *
 * Actual regional GeoJSON files are loaded directly by CesiumAtlasAdapter.
 */
export const ATLAS_GEOJSON_SLOTS: Partial<
  Record<AtlasLayerId, AtlasFeatureCollection>
> = {};
