import * as Cesium from 'cesium';
import type {
  AtlasDatasetMeta,
  AtlasLayerId,
  AtlasRegionId,
  NearestLandslideResult,
  SearchLocation,
  SelectedAtlasFeature,
  ThematicField,
} from '../types/atlas';
import type { AtlasEngineOptions, AtlasMapEngine } from './types';

const BOUNDARIES: Array<{
  id: AtlasRegionId;
  name: string;
  file: string;
  parent: 'wb' | 'sikkim';
}> = [
  { id: 'kalimpong', name: 'Kalimpong District', file: 'kpg_district.geojson', parent: 'wb' },
  { id: 'darjeeling', name: 'Darjeeling District', file: 'darj_district.geojson', parent: 'wb' },
  { id: 'north-sikkim', name: 'North Sikkim', file: 'north_skm.geojson', parent: 'sikkim' },
  { id: 'south-sikkim', name: 'South Sikkim', file: 'south_skm.geojson', parent: 'sikkim' },
  { id: 'east-sikkim', name: 'East Sikkim', file: 'east_skm.geojson', parent: 'sikkim' },
  { id: 'west-sikkim', name: 'West Sikkim', file: 'west_skm.geojson', parent: 'sikkim' },
];

const REGION_DATASETS: Record<AtlasRegionId, AtlasLayerId[]> = {
  kalimpong: ['kalimpong-inventory'],
  darjeeling: ['kalimpong-inventory'],
  sikkim: ['kalimpong-inventory'],
  'north-sikkim': ['kalimpong-inventory'],
  'south-sikkim': ['kalimpong-inventory'],
  'east-sikkim': ['kalimpong-inventory'],
  'west-sikkim': ['kalimpong-inventory'],
};

const FIELD_COLORS: Record<ThematicField, Record<string, string>> = {
  lulc: {
    'Sparse vegetation': '#FF3B30',
    'Moderate vegetation': '#00C853',
    'Thick vegetation': '#00B8D9',
    Barren: '#FFB000',
    'Extensive cut slope': '#FF00A8',
    'Barren (snow)': '#FFFFFF',
    'Cultivated land': '#A6E000',
    'Tea plantation': '#7C3AED',
    'Extensive slope cut': '#F97316',
    Settlement: '#FDE047',
    'Barren (snow cover)': '#D1D5DB',
  },
  geom11: {
    'Highly dissected hill': '#FF3B30',
    'Lowly dissected hill': '#00C8FF',
    'Denudational hill slope': '#FFB000',
    'Moderately dissected hill': '#A855F7',
    Escarpment: '#00C853',
    'Channel wall': '#F472B6',
    Permafrost: '#FFFFFF',
    'Depositional mid slope': '#FB923C',
    'Colluvial foot slope': '#14B8A6',
    'Colluvial fan': '#E879F9',
    Ridge: '#FACC15',
    Terrace: '#60A5FA',
  },
  material_t: {
    Rock: '#FF3B30',
    Debris: '#FFB000',
    Colluvium: '#00C8FF',
    Permafrost: '#A855F7',
    Pemafrost: '#A855F7',
  },
  landslide_: {
    Slide: '#FF3B30',
    'Debris flow': '#FFB000',
    Fall: '#00C8FF',
  },
};

const DEFAULT_FIELD_COLORS = [
  '#FF3B30',
  '#00C8FF',
  '#FFB000',
  '#A855F7',
  '#00C853',
  '#F472B6',
  '#F97316',
  '#14B8A6',
];

const FIELD_LABELS: Record<ThematicField, string> = {
  lulc: 'Land cover',
  geom11: 'Terrain / landform',
  material_t: 'Material',
  landslide_: 'Landslide type',
};

// District boundary styling
const ACTIVE_BOUNDARY_COLOR = '#FFE600';
const INACTIVE_BOUNDARY_COLOR = '#FFFFFF';
const ACTIVE_BOUNDARY_WIDTH = 4;
const INACTIVE_BOUNDARY_WIDTH = 1.5;

function valueOf(entity: Cesium.Entity, key: string): unknown {
  return entity.properties?.getValue(Cesium.JulianDate.now())?.[key];
}

function radiansToDegrees(value: number): number {
  return (value * 180) / Math.PI;
}

function haversine(
  a: [number, number],
  b: [number, number],
): number {
  const R = 6371008.8;
  const rad = Math.PI / 180;

  const dLat = (b[1] - a[1]) * rad;
  const dLon = (b[0] - a[0]) * rad;

  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a[1] * rad) *
      Math.cos(b[1] * rad) *
      Math.sin(dLon / 2) ** 2;

  return 2 * R * Math.asin(Math.sqrt(x));
}

function nearestOnSegment(
  point: [number, number],
  a: [number, number],
  b: [number, number],
): [number, number] {
  const lat0 = (point[1] * Math.PI) / 180;
  const scaleX = Math.cos(lat0);

  const ax = (a[0] - point[0]) * scaleX;
  const ay = a[1] - point[1];

  const bx = (b[0] - point[0]) * scaleX;
  const by = b[1] - point[1];

  const dx = bx - ax;
  const dy = by - ay;

  const t = Math.max(
    0,
    Math.min(
      1,
      -(ax * dx + ay * dy) / (dx * dx + dy * dy || 1),
    ),
  );

  return [
    point[0] + (ax + t * dx) / (scaleX || 1),
    point[1] + ay + t * dy,
  ];
}

export class CesiumAtlasAdapter implements AtlasMapEngine {
  readonly engineId = 'cesium' as const;

  private viewer: Cesium.Viewer | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private clickHandler: Cesium.ScreenSpaceEventHandler | null = null;
  private destroyed = false;

  private dataSources = new Map<AtlasLayerId, Cesium.GeoJsonDataSource>();
  private boundarySources = new Map<AtlasRegionId, Cesium.GeoJsonDataSource>();

  // Separate ground-clamped boundary lines.
  private boundaryLines = new Map<AtlasRegionId, Cesium.Entity[]>();

  private loading = new Map<AtlasLayerId, Promise<void>>();
  private visibility: Record<AtlasLayerId, boolean>;

  private activeRegion: AtlasRegionId = 'kalimpong';
  private thematicField: ThematicField = 'landslide_';
  private thematicCategory?: string;

  private searchEntities: Cesium.Entity[] = [];

  constructor(private readonly options: AtlasEngineOptions) {
    this.visibility = { ...options.visibility };
  }

  mount(container: HTMLElement): void {
    Cesium.Ion.defaultAccessToken =
      import.meta.env.VITE_CESIUM_ION_TOKEN || '';

    this.viewer = new Cesium.Viewer(container, {
      baseLayer: false,
      terrainProvider: new Cesium.EllipsoidTerrainProvider(),
      animation: false,
      timeline: false,
      geocoder: false,
      homeButton: false,
      sceneModePicker: false,
      navigationHelpButton: true,
      fullscreenButton: false,
      infoBox: false,
      selectionIndicator: false,
      scene3DOnly: true,
      requestRenderMode: true,
      maximumRenderTimeChange: Infinity,
    });

    this.addImagery();

    this.viewer.scene.globe.depthTestAgainstTerrain = true;
    this.viewer.scene.globe.enableLighting = true;
    this.viewer.scene.verticalExaggeration = 1.8;

    // Enable full 3D map navigation
    this.viewer.scene.screenSpaceCameraController.enableRotate = true;
    this.viewer.scene.screenSpaceCameraController.enableTranslate = true;
    this.viewer.scene.screenSpaceCameraController.enableZoom = true;
    this.viewer.scene.screenSpaceCameraController.enableTilt = true;
    this.viewer.scene.screenSpaceCameraController.enableLook = true;

    this.viewer.scene.screenSpaceCameraController.minimumZoomDistance = 100;
    this.viewer.scene.screenSpaceCameraController.maximumZoomDistance = 2000000;

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);

    this.setupFeatureSelection();

    void this.initialise();
  }

  private async initialise(): Promise<void> {
    await this.loadBoundaries();
    await this.loadTerrain();

    await Promise.all(
      this.options.datasetsMeta.map((dataset) => this.loadDataset(dataset)),
    );

    console.info(
      `[Atlas] Loaded ${this.dataSources.size}/${this.options.datasetsMeta.length} master landslide source`,
    );

    await this.setRegion('kalimpong');
  }

  private addImagery(): void {
    if (!this.viewer) return;

    this.viewer.imageryLayers.addImageryProvider(
      new Cesium.UrlTemplateImageryProvider({
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        credit: 'Tiles © Esri, Maxar, Earthstar Geographics',
        maximumLevel: 19,
      }),
    );

    this.viewer.imageryLayers.addImageryProvider(
      new Cesium.UrlTemplateImageryProvider({
        url: 'https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        credit: 'Esri World Boundaries and Places',
        maximumLevel: 19,
      }),
    );
  }

  private async loadTerrain(): Promise<void> {
    if (!this.viewer) return;

    try {
      const terrain = await Cesium.createWorldTerrainAsync();

      if (!this.destroyed && this.viewer) {
        this.viewer.terrainProvider = terrain;
        this.viewer.scene.requestRender();
      }
    } catch (error) {
      console.error('Could not load Cesium World Terrain:', error);
    }
  }

  private async loadBoundaries(): Promise<void> {
    if (!this.viewer) return;

    await Promise.all(
      BOUNDARIES.map(async (boundary) => {
        try {
          const source = await Cesium.GeoJsonDataSource.load(
            `/data/${boundary.file}`,
            {
              clampToGround: true,
              fill: Cesium.Color.TRANSPARENT,
              stroke: Cesium.Color.TRANSPARENT,
              strokeWidth: 0,
            },
          );

          if (this.destroyed || !this.viewer) return;

          source.name = boundary.name;

          // Keep the source for camera navigation, but hide the invisible
          // polygons so they don't intercept map clicks or waste rendering.
          source.entities.values.forEach((entity) => {
            if (entity.polygon) {
              entity.polygon.material =
                new Cesium.ColorMaterialProperty(Cesium.Color.TRANSPARENT);

              entity.polygon.outline =
                new Cesium.ConstantProperty(false);
            }
          });

          source.show = false;

          await this.viewer.dataSources.add(source);
          this.boundarySources.set(boundary.id, source);

          // Create independent ground-clamped boundary lines.
          this.createBoundaryLines(boundary.id, source);
        } catch (error) {
          console.error(
            `Could not load ${boundary.name} boundary`,
            error,
          );
        }
      }),
    );

    this.updateBoundaryHighlight();
  }

  /**
   * Extracts the outer rings of boundary polygons and draws them
   * as ground-clamped polylines. This is more reliable than polygon
   * outlines when displaying boundaries over Cesium terrain.
   */
  private createBoundaryLines(
    regionId: AtlasRegionId,
    source: Cesium.GeoJsonDataSource,
  ) {
    const viewer = this.viewer;
    if (!viewer) return;

    const lines: Cesium.Entity[] = [];

    const addRing = (positions: Cesium.Cartesian3[]) => {
      if (!positions || positions.length < 3) return;

      const ring = [...positions];

      // Close the boundary ring.
      ring.push(positions[0]);

      const line = viewer.entities.add({
        polyline: {
          positions: ring,
          width: 5,
          material: Cesium.Color.fromCssColorString('#FFE600'),
          clampToGround: true,
          arcType: Cesium.ArcType.GEODESIC,
        },
      });

      lines.push(line);
    };

    for (const entity of source.entities.values) {
      if (!entity.polygon) continue;

      const hierarchy = entity.polygon.hierarchy?.getValue(
        Cesium.JulianDate.now(),
      );

      if (!hierarchy) continue;

      addRing(hierarchy.positions);

      // Include interior rings if present.
      for (const hole of hierarchy.holes ?? []) {
        addRing(hole.positions);
      }
    }

    this.boundaryLines.set(regionId, lines);

    console.log(
      `[Atlas] ${regionId}: created ${lines.length} boundary lines`,
    );
  }

  /**
   * Highlights the active district boundary.
   *
   * For the Sikkim overview, all four Sikkim district boundaries
   * receive the active styling.
   */
  private updateBoundaryHighlight(): void {
    if (!this.viewer) return;

    const activeIds: AtlasRegionId[] =
      this.activeRegion === 'sikkim'
        ? [
            'north-sikkim',
            'south-sikkim',
            'east-sikkim',
            'west-sikkim',
          ]
        : [this.activeRegion];

    for (const [regionId, lines] of this.boundaryLines) {
      const active = activeIds.includes(regionId);

      const color = Cesium.Color.fromCssColorString(
        active ? ACTIVE_BOUNDARY_COLOR : INACTIVE_BOUNDARY_COLOR,
      );

      for (const line of lines) {
        if (!line.polyline) continue;

        line.polyline.width = new Cesium.ConstantProperty(
          active ? ACTIVE_BOUNDARY_WIDTH : INACTIVE_BOUNDARY_WIDTH,
        );

        line.polyline.material = new Cesium.ColorMaterialProperty(
          color.withAlpha(active ? 1 : 0.65),
        );

        line.show = true;
      }
    }

    this.viewer.scene.requestRender();
  }

  private loadDataset(dataset: AtlasDatasetMeta): Promise<void> {
    if (!this.viewer || this.destroyed || this.dataSources.has(dataset.id)) {
      return Promise.resolve();
    }

    const existingLoad = this.loading.get(dataset.id);
    if (existingLoad) return existingLoad;

    const loadPromise = (async () => {
      try {
        const file = dataset.expectedFile.split('/').pop()!;
        const source = await Cesium.GeoJsonDataSource.load(
          `/data/${file}`,
          { clampToGround: true },
        );

        if (this.destroyed || !this.viewer) return;

        source.name = dataset.name;
        this.styleDataset(source);
        source.show = false;

        await this.viewer.dataSources.add(source);
        this.dataSources.set(dataset.id, source);
      } catch (error) {
        console.error(`Could not load ${dataset.name}`, error);
      }
    })();

    this.loading.set(dataset.id, loadPromise);

    void loadPromise.finally(() => {
      if (this.loading.get(dataset.id) === loadPromise) {
        this.loading.delete(dataset.id);
      }
    });

    return loadPromise;
  }

  private styleDataset(source: Cesium.GeoJsonDataSource): void {
    let polygonCount = 0;

    for (const entity of source.entities.values) {
      if (!entity.polygon) continue;

      polygonCount++;

      const category = valueOf(entity, 'landslide_');
      const color = this.categoryColor(category);

      // Drape the polygon onto Cesium terrain.
      entity.polygon.height = undefined;
      entity.polygon.extrudedHeight = undefined;
      entity.polygon.perPositionHeight =
        new Cesium.ConstantProperty(false);

      entity.polygon.classificationType =
        new Cesium.ConstantProperty(
          Cesium.ClassificationType.TERRAIN,
        );

      entity.polygon.material =
        new Cesium.ColorMaterialProperty(
          color.withAlpha(0.85),
        );

      entity.polygon.outline =
        new Cesium.ConstantProperty(false);

      entity.show = true;
    }

    console.info(
      `[Atlas] Styled ${polygonCount} terrain-classified polygon entities`,
    );
  }

  private categoryColor(raw: unknown): Cesium.Color {
    const value = String(raw ?? 'Unclassified').trim();

    const colors: Record<string, string> = {
      Slide: '#FF3B30',
      'Debris flow': '#FFB000',
      Fall: '#00C8FF',
      Unclassified: '#A855F7',
    };

    const hex = colors[value] ?? colors.Unclassified;

    return (
      Cesium.Color.fromCssColorString(hex) ??
      Cesium.Color.WHITE
    );
  }

  private datasetIdsForRegion(
    region: AtlasRegionId,
  ): AtlasLayerId[] {
    return REGION_DATASETS[region] ?? [];
  }

  async setRegion(regionId: AtlasRegionId): Promise<void> {
    if (!this.viewer || this.destroyed) return;

    this.activeRegion = regionId;

    const ids = this.datasetIdsForRegion(regionId);

    const datasets = this.options.datasetsMeta.filter(
      (dataset) =>
        ids.includes(dataset.id) &&
        this.visibility[dataset.id],
    );

    await Promise.all(
      datasets.map((dataset) => this.loadDataset(dataset)),
    );

    const activeIds = this.datasetIdsForRegion(
      this.activeRegion,
    );

    for (const [id, source] of this.dataSources) {
      source.show =
        activeIds.includes(id) &&
        !!this.visibility[id];
    }

    this.updateBoundaryHighlight();

    await this.flyToBoundary(regionId);

    this.viewer?.scene.requestRender();
  }

  private async flyToBoundary(
    regionId: AtlasRegionId,
  ): Promise<void> {
    if (!this.viewer) return;

    this.viewer.camera.lookAtTransform(Cesium.Matrix4.IDENTITY);

    const ids: AtlasRegionId[] =
      regionId === 'sikkim'
        ? [
            'north-sikkim',
            'south-sikkim',
            'east-sikkim',
            'west-sikkim',
          ]
        : [regionId];

    const entities = ids.flatMap(
      (id) =>
        this.boundarySources.get(id)?.entities.values ?? [],
    );

    if (entities.length) {
      await this.viewer.flyTo(entities, {
        duration: 1.4,
        offset: new Cesium.HeadingPitchRange(
          0,
          Cesium.Math.toRadians(-48),
          0,
        ),
      });
    }
  }

  setVisibility(
    visibility: Record<AtlasLayerId, boolean>,
  ): void {
    this.visibility = { ...visibility };

    const ids = this.datasetIdsForRegion(this.activeRegion);

    for (const dataset of this.options.datasetsMeta) {
      const shouldShow = ids.includes(dataset.id) && !!this.visibility[dataset.id];
      const source = this.dataSources.get(dataset.id);

      if (shouldShow && !source) {
        void this.loadDataset(dataset).then(() => {
          const currentIds = this.datasetIdsForRegion(this.activeRegion);
          const loaded = this.dataSources.get(dataset.id);

          if (loaded) {
            loaded.show =
              currentIds.includes(dataset.id) && !!this.visibility[dataset.id];
            this.viewer?.scene.requestRender();
          }
        });
      } else if (source) {
        source.show = shouldShow;
      }
    }

    this.viewer?.scene.requestRender();
  }

  setThematicField(
    field: ThematicField,
    category?: string,
  ): void {
    this.thematicField = field;
    this.thematicCategory = category;

    for (const source of this.dataSources.values()) {
      for (const entity of source.entities.values) {
        if (!entity.polygon) continue;

        const raw = valueOf(entity, field);
        const value = String(raw ?? 'Unclassified').trim();

        const matches = !category || value === category;

        entity.show = matches;

        entity.polygon.material = new Cesium.ColorMaterialProperty(
          this.categoryColor(raw),
        );
      }
    }

    this.viewer?.scene.requestRender();
  }

  flyToLocation(location: SearchLocation): void {
    if (!this.viewer) return;

    this.viewer.camera.lookAtTransform(Cesium.Matrix4.IDENTITY);

    const destination = Cesium.Cartesian3.fromDegrees(
      location.longitude,
      location.latitude,
      5000,
    );

    this.viewer.camera.flyTo({
      destination,
      orientation: {
        heading: 0,
        pitch: Cesium.Math.toRadians(-90),
        roll: 0,
      },
      duration: 2,
    });
  }

  orbitCamera(direction: 'left' | 'right'): void {
    if (!this.viewer) return;

    const camera = this.viewer.camera;
    const step = Cesium.Math.toRadians(direction === 'left' ? -30 : 30);

    const canvas = this.viewer.scene.canvas;
    const center = new Cesium.Cartesian2(
      canvas.clientWidth / 2,
      canvas.clientHeight / 2,
    );

    const ray = camera.getPickRay(center);
    const target = ray
      ? this.viewer.scene.globe.pick(ray, this.viewer.scene)
      : undefined;

    if (target) {
      const distance = Cesium.Cartesian3.distance(camera.positionWC, target);
      const nextHeading = camera.heading + step;
      const pitch = camera.pitch;

      camera.lookAt(
        target,
        new Cesium.HeadingPitchRange(nextHeading, pitch, distance),
      );
      // Always unlock transform immediately so user drag/zoom continues working.
      camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
    } else {
      camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
      camera.rotateLeft(step);
    }

    this.viewer.scene.requestRender();
  }

  toggleTilt(): void {
    if (!this.viewer) return;

    const camera = this.viewer.camera;
    camera.lookAtTransform(Cesium.Matrix4.IDENTITY);

    const currentPitchDeg = Cesium.Math.toDegrees(camera.pitch);

    // If steep / nearly top-down, tilt to 3D ridge view (-35°); otherwise go top-down (-88°).
    const nextPitch =
      currentPitchDeg < -60
        ? Cesium.Math.toRadians(-35)
        : Cesium.Math.toRadians(-88);

    const canvas = this.viewer.scene.canvas;
    const center = new Cesium.Cartesian2(
      canvas.clientWidth / 2,
      canvas.clientHeight / 2,
    );
    const ray = camera.getPickRay(center);
    const target = ray
      ? this.viewer.scene.globe.pick(ray, this.viewer.scene)
      : undefined;

    if (target) {
      const distance = Cesium.Cartesian3.distance(camera.positionWC, target);
      camera.flyToBoundingSphere(new Cesium.BoundingSphere(target, 0), {
        offset: new Cesium.HeadingPitchRange(camera.heading, nextPitch, distance),
        duration: 0.6,
      });
    } else {
      camera.setView({
        orientation: {
          heading: camera.heading,
          pitch: nextPitch,
          roll: 0,
        },
      });
      this.viewer.scene.requestRender();
    }
  }

  findNearest(
    location: SearchLocation,
    radiusKm: number,
    limit = 5,
  ): NearestLandslideResult[] {
    const point: [number, number] = [
      location.longitude,
      location.latitude,
    ];

    const results: NearestLandslideResult[] = [];

    for (const dataset of this.options.datasetsMeta) {
      if (
        !this.datasetIdsForRegion(this.activeRegion).includes(
          dataset.id,
        ) ||
        !this.visibility[dataset.id]
      ) {
        continue;
      }

      const source = this.dataSources.get(dataset.id);
      if (!source) continue;

      for (const entity of source.entities.values) {
        if (!entity.polygon || entity.show === false) continue;

        const hierarchy = entity.polygon.hierarchy?.getValue(
          Cesium.JulianDate.now(),
        );

        if (!hierarchy) continue;

        const rings: Cesium.Cartesian3[][] = [
          hierarchy.positions,
          ...(hierarchy.holes ?? []).map(
            (hole: Cesium.PolygonHierarchy) => hole.positions,
          ),
        ];

        let bestDistance = Number.POSITIVE_INFINITY;
        let bestPoint: [number, number] | null = null;
        let inside = false;

        for (const ring of rings) {
          const coords = ring.map((position) => {
            const cartographic =
              Cesium.Cartographic.fromCartesian(position);

            return [
              radiansToDegrees(cartographic.longitude),
              radiansToDegrees(cartographic.latitude),
            ] as [number, number];
          });

          if (ring === rings[0]) {
            for (
              let i = 0, j = coords.length - 1;
              i < coords.length;
              j = i++
            ) {
              const xi = coords[i][0];
              const yi = coords[i][1];
              const xj = coords[j][0];
              const yj = coords[j][1];

              if (
                (yi > point[1]) !== (yj > point[1]) &&
                point[0] <
                  ((xj - xi) * (point[1] - yi)) /
                    ((yj - yi) || 1e-12) +
                    xi
              ) {
                inside = !inside;
              }
            }
          }

          for (let i = 0; i < coords.length; i++) {
            const a = coords[i];
            const b = coords[(i + 1) % coords.length];

            const candidate = nearestOnSegment(point, a, b);
            const distance = haversine(point, candidate);

            if (distance < bestDistance) {
              bestDistance = distance;
              bestPoint = candidate;
            }
          }
        }

        if (inside) {
          bestDistance = 0;
          bestPoint = point;
        }

        if (bestPoint && bestDistance <= radiusKm * 1000) {
          const props =
            entity.properties?.getValue(
              Cesium.JulianDate.now(),
            ) ?? {};

          results.push({
            id: String(entity.id),
            datasetId: dataset.id,
            datasetName: dataset.name,
            distanceMetres: bestDistance,
            longitude: bestPoint[0],
            latitude: bestPoint[1],
            properties: props,
          });
        }
      }
    }

    return results
      .sort((a, b) => a.distanceMetres - b.distanceMetres)
      .slice(0, limit);
  }

  showSearchResults(
    location: SearchLocation,
    results: NearestLandslideResult[],
  ): void {
    this.clearSearchResults();

    if (!this.viewer) return;

    const pin = this.viewer.entities.add({
      position: Cesium.Cartesian3.fromDegrees(
        location.longitude,
        location.latitude,
      ),
      point: {
        pixelSize: 13,
        color: Cesium.Color.YELLOW,
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 2,
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
      },
      label: {
        text: 'Selected location',
        font: '12px sans-serif',
        pixelOffset: new Cesium.Cartesian2(0, -22),
        fillColor: Cesium.Color.WHITE,
        outlineColor: Cesium.Color.BLACK,
        outlineWidth: 3,
        style: Cesium.LabelStyle.FILL_AND_OUTLINE,
        heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
      },
    });

    this.searchEntities.push(pin);

    results.forEach((result, index) => {
      const source = this.dataSources.get(result.datasetId);
      const entity = source?.entities.getById(result.id);

      if (entity?.polygon) {
        entity.polygon.material =
          new Cesium.ColorMaterialProperty(
            (
              index === 0
                ? Cesium.Color.YELLOW
                : Cesium.Color.CYAN
            ).withAlpha(0.9),
          );
      }

      const line = this.viewer!.entities.add({
        polyline: {
          positions: Cesium.Cartesian3.fromDegreesArray([
            location.longitude,
            location.latitude,
            result.longitude,
            result.latitude,
          ]),
          width: index === 0 ? 4 : 2,
          material:
            index === 0
              ? Cesium.Color.YELLOW
              : Cesium.Color.CYAN,
          clampToGround: true,
        },
      });

      this.searchEntities.push(line);

      const marker = this.viewer!.entities.add({
        position: Cesium.Cartesian3.fromDegrees(
          result.longitude,
          result.latitude,
        ),
        point: {
          pixelSize: index === 0 ? 11 : 8,
          color:
            index === 0
              ? Cesium.Color.YELLOW
              : Cesium.Color.CYAN,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 2,
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        },
        label: {
          text: `${index + 1} · ${(result.distanceMetres / 1000).toFixed(2)} km`,
          font: '11px sans-serif',
          pixelOffset: new Cesium.Cartesian2(0, -18),
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
        },
      });

      this.searchEntities.push(marker);
    });

    this.viewer.scene.requestRender();
  }

  clearSearchResults(): void {
    if (!this.viewer) return;

    this.searchEntities.forEach((entity) => {
      this.viewer?.entities.remove(entity);
    });

    this.searchEntities = [];

    for (const source of this.dataSources.values()) {
      for (const entity of source.entities.values) {
        if (!entity.polygon) continue;

        const raw = valueOf(entity, this.thematicField);
        entity.show = true;
        entity.polygon.material = new Cesium.ColorMaterialProperty(
          this.categoryColor(raw),
        );
      }
    }

    this.viewer.scene.requestRender();
  }

  private setupFeatureSelection(): void {
    if (!this.viewer) return;

    this.clickHandler = new Cesium.ScreenSpaceEventHandler(
      this.viewer.scene.canvas,
    );

    this.clickHandler.setInputAction(
      (event: Cesium.ScreenSpaceEventHandler.PositionedEvent) => {
        if (!this.viewer) return;

        const picked = this.viewer.scene.pick(event.position);
        const pickedEntity =
          Cesium.defined(picked) && picked.id instanceof Cesium.Entity
            ? picked.id
            : null;

        // Only treat the click as a feature selection if it belongs
        // to one of the landslide dataSources (ignore invisible district boundaries).
        const match = pickedEntity
          ? [...this.dataSources.entries()].find(([, source]) =>
              source.entities.contains(pickedEntity),
            )
          : undefined;

        if (!match || !pickedEntity) {
          // Try exact terrain position first, then fall back to globe ray pick.
          let cartesian: Cesium.Cartesian3 | undefined;

          if (this.viewer.scene.pickPositionSupported) {
            cartesian = this.viewer.scene.pickPosition(event.position);
          }

          if (!Cesium.defined(cartesian)) {
            const ray = this.viewer.camera.getPickRay(event.position);
            if (ray) {
              cartesian = this.viewer.scene.globe.pick(ray, this.viewer.scene);
            }
          }

          if (Cesium.defined(cartesian)) {
            const cartographic = Cesium.Cartographic.fromCartesian(cartesian);

            this.options.callbacks.onMapLocationSelect?.({
              latitude: radiansToDegrees(cartographic.latitude),
              longitude: radiansToDegrees(cartographic.longitude),
              label: 'Map-selected location',
            });
          }

          this.options.callbacks.onSelectFeature(null);
          return;
        }

        const dataset = this.options.datasetsMeta.find(
          (item) => item.id === match[0],
        );

        if (!dataset) return;

        const properties =
          pickedEntity.properties?.getValue(Cesium.JulianDate.now()) ?? {};

        const fields = Object.entries(properties)
          .filter(([, value]) => value !== null && value !== undefined)
          .map(([label, value]) => ({
            label,
            value:
              typeof value === 'object'
                ? JSON.stringify(value)
                : String(value),
          }));

        const title = String(
          properties.gid ??
            properties.SLIDE_NO ??
            properties.OBJECTID ??
            properties.landslide_ ??
            dataset.name,
        );

        const selected: SelectedAtlasFeature = {
          id: String(pickedEntity.id),
          datasetId: dataset.id,
          datasetName: dataset.name,
          geometryLabel: dataset.geometryLabel,
          title,
          subtitle: `${dataset.name} · ${dataset.geometryLabel}`,
          isPlaceholder: false,
          note: dataset.sourceLabel,
          fields,
        };

        this.options.callbacks.onSelectFeature(selected);
      },
      Cesium.ScreenSpaceEventType.LEFT_CLICK,
    );
  }

  setSelectedFeatureId(_id: string | null): void {
    this.viewer?.scene.requestRender();
  }

  resetView(): void {
    this.viewer?.camera.lookAtTransform(Cesium.Matrix4.IDENTITY);
    this.clearSearchResults();
    void this.setRegion(this.activeRegion);
  }

  resize(): void {
    this.viewer?.resize();
    this.viewer?.scene.requestRender();
  }

  dispose(): void {
    this.destroyed = true;

    this.resizeObserver?.disconnect();
    this.clickHandler?.destroy();

    this.dataSources.clear();
    this.boundarySources.clear();
    this.boundaryLines.clear();
    this.loading.clear();
    this.searchEntities = [];

    if (this.viewer && !this.viewer.isDestroyed()) {
      this.viewer.destroy();
    }

    this.viewer = null;
  }
}

export const THEMATIC_FIELD_LABELS = FIELD_LABELS;
export const THEMATIC_FIELD_COLORS = FIELD_COLORS;

export function getThematicHexColor(
  field: ThematicField,
  raw: string,
): string {
  const mapped = FIELD_COLORS[field][raw];

  if (mapped) return mapped;
  if (raw === 'Unclassified') return '#A855F7';

  return DEFAULT_FIELD_COLORS[
    Math.abs(
      [...raw].reduce(
        (sum, character) => sum + character.charCodeAt(0),
        0,
      ),
    ) % DEFAULT_FIELD_COLORS.length
  ];
}