import type { AtlasDatasetMeta } from '../types/atlas';

/**
 * One master landslide inventory for Kalimpong, Darjeeling and Sikkim.
 * Region selection changes the camera only. It does not switch data files.
 */
export const ATLAS_DATASETS_META: AtlasDatasetMeta[] = [
  {
    id: 'kalimpong-inventory',
    name: 'Regional landslide inventory',
    geometryLabel: 'Polygons',
    geometryKind: 'Polygon',
    featureCount: 5580,
    countUnit: 'polygons',
    color: '#FF3B30',
    glyph: 'polygon',
    defaultVisible: true,
    sourceLabel: 'LANDSLIDE_POLYGONS.geojson',
    description: 'Master landslide polygon inventory covering Kalimpong, Darjeeling, Sikkim and Jalpaiguri.',
    expectedFile: 'public/data/LANDSLIDE_POLYGONS.geojson',
    expectedCrs: 'EPSG:4326',
    statusNote: '5,580 polygon and multipolygon features',
    regionId: 'kalimpong',
    sourceType: 'inventory',
  },
];

export const TOTAL_KNOWN_FEATURES = 5580;
