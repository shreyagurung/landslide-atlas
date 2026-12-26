export interface MethodologyStage { number: string; title: string; summary: string; detail: string; }

export const METHODOLOGY_STAGES: MethodologyStage[] = [
  { number: '01', title: 'Regional inventory preparation', summary: 'The regional inventory is separated by the district attribute.', detail: 'The master polygon collection is filtered into Kalimpong, Darjeeling, North Sikkim, South Sikkim, East Sikkim and West Sikkim. The original Block II research polygons remain a separate dataset.' },
  { number: '02', title: 'GeoJSON preparation', summary: 'Polygon geometries and source attributes are retained.', detail: 'Regional files use WGS84 geographic coordinates (EPSG:4326 / CRS84). Original feature properties are preserved so visitors can inspect the attributes recorded for each mapped polygon.' },
  { number: '03', title: 'Thematic classification', summary: 'Polygon colours respond to selected GeoJSON attributes.', detail: 'Visitors can explore land cover (lulc), terrain and landform (geom11), material (material_t), and landslide classification (landslide_). Category colours are explanatory symbology, not susceptibility or severity ratings.' },
  { number: '04', title: 'Regional navigation and proximity', summary: 'Visitors can explore district boundaries and search near a selected location.', detail: 'A locality search, coordinate input or map-selected point can be compared with loaded regional polygons. Distance is measured to the nearest polygon edge. Results describe proximity to mapped inventory features, not current hazard or household safety.' },
];

export interface LimitationItem { title: string; body: string; }
export const LIMITATIONS: LimitationItem[] = [
  { title: 'Inventory completeness', body: 'The mapped polygons represent records in the source inventory. They should not be interpreted as a complete record of every landslide that has occurred.' },
  { title: 'Attribute interpretation', body: 'Land cover, terrain, material and landslide classification describe attributes recorded in the source data. They do not independently establish cause, current activity, susceptibility or future probability.' },
  { title: 'Proximity is not risk', body: 'Distance from a selected location to a mapped polygon is a spatial measurement only. It is not an engineering assessment, warning, or statement about the safety of a property.' },
  { title: 'Different source scopes', body: 'The Block II research polygons and regional inventory are separate datasets with different origins and scopes. Their records should not be combined or compared as though they were collected using identical methods.' },
];

export const CESIUM_INTEGRATION_STEPS = [
  { step: '1', file: 'public/data/*.geojson', note: 'Keep the six district-filtered regional polygon files, administrative boundaries and separate Block II research polygons in the public data directory.' },
  { step: '2', file: 'src/data/layers.ts', note: 'Register each polygon dataset with its verified feature count, region, source and file path.' },
  { step: '3', file: 'src/map/CesiumAtlasAdapter.ts', note: 'Load regional polygons on demand, apply thematic attribute colours, and calculate nearest polygon-edge distances.' },
];
