export type AtlasLayerId = string;

export type AtlasRegionId =
  | 'kalimpong'
  | 'darjeeling'
  | 'sikkim'
  | 'north-sikkim'
  | 'south-sikkim'
  | 'east-sikkim'
  | 'west-sikkim';

export type GeometryKind = 'Point' | 'Polygon' | 'Historical event';
export type AtlasSourceType = 'research' | 'inventory';
export type ThematicField = 'lulc' | 'geom11' | 'material_t' | 'landslide_';

export interface AtlasDatasetMeta {
  id: AtlasLayerId;
  name: string;
  geometryLabel: string;
  geometryKind: GeometryKind;
  featureCount: number;
  countUnit: string;
  color: string;
  glyph: 'point' | 'polygon' | 'event';
  defaultVisible: boolean;
  sourceLabel: string;
  description: string;
  expectedFile: string;
  expectedCrs: string;
  statusNote: string;
  regionId?: AtlasRegionId;
  sourceType?: AtlasSourceType;
}

export interface AtlasBoundaryMeta {
  id: AtlasRegionId;
  name: string;
  expectedFile: string;
  expectedCrs: string;
  color: string;
  defaultVisible: boolean;
}

export interface SelectedAtlasFeature {
  id: string;
  datasetId: AtlasLayerId;
  datasetName: string;
  geometryLabel: string;
  title: string;
  subtitle: string;
  isPlaceholder: boolean;
  fields: Array<{ label: string; value: string; mono?: boolean }>;
  note: string;
}

export interface AtlasFeatureCollection {
  type: 'FeatureCollection';
  name: string;
  crs: string;
  features: Array<{
    type: 'Feature';
    id: string;
    geometry: { type: 'Point' | 'Polygon' | 'MultiPolygon' | 'LineString'; coordinates: unknown };
    properties: Record<string, unknown>;
  }>;
}

export interface NearestLandslideResult {
  id: string;
  datasetId: AtlasLayerId;
  datasetName: string;
  distanceMetres: number;
  latitude: number;
  longitude: number;
  properties: Record<string, unknown>;
}

export interface SearchLocation {
  latitude: number;
  longitude: number;
  label: string;
}
