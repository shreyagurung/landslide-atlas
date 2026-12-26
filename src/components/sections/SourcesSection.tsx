
import {
  Database,
  FileText,
  MapPinned,
  ExternalLink,
  Layers3,
  Globe2,
  Search,
} from 'lucide-react';

import { ATLAS_DATASETS_META } from '../../data/layers';

const LANDSLIDE_TYPES = [
  {
    name: 'Slide',
    color: '#FF3B30',
    description:
      'The movement of soil, rock or a mixture of materials downslope along a distinct surface of failure. Slides can be rotational or translational.',
  },
  {
    name: 'Debris flow',
    color: '#FFB000',
    description:
      'A flowing mixture of water, soil, rock and loose debris moving downslope, often following channels or drainage paths.',
  },
  {
    name: 'Fall',
    color: '#00C8FF',
    description:
      'The detachment of rock or earth material from a steep slope or cliff, followed by falling, bouncing or rolling downslope.',
  },
  {
    name: 'Unclassified',
    color: '#A855F7',
    description:
      'Records where the landslide type is not specified in the available source attributes. This does not mean the feature is inactive or uncertain.',
  },
];

const DISTRICT_COUNTS = [
  { name: 'North Sikkim', count: 1529 },
  { name: 'Darjeeling', count: 1330 },
  { name: 'West Sikkim', count: 1091 },
  { name: 'East Sikkim', count: 713 },
  { name: 'South Sikkim', count: 492 },
  { name: 'Jalpaiguri', count: 324 },
  { name: 'Kalimpong', count: 101 },
];

const METHODOLOGY_STAGES = [
  {
    number: '01',
    title: 'Source data',
    icon: Database,
    description:
      'Existing landslide records are brought together from available institutional, regional and research inventories.',
  },
  {
    number: '02',
    title: 'Data preparation',
    icon: Layers3,
    description:
      'Spatial datasets are organised into GeoJSON format, retaining the available geometries and attributes of individual records.',
  },
  {
    number: '03',
    title: 'Spatial visualisation',
    icon: Globe2,
    description:
      'Mapped features are displayed over satellite imagery and 3D terrain using CesiumJS, alongside administrative boundaries.',
  },
  {
    number: '04',
    title: 'Exploration',
    icon: Search,
    description:
      'Users can explore different regions, inspect individual landslide records and measure proximity to mapped features.',
  },
];

export function SourcesSection() {
  return (
    <section id="sources" className="bg-paper">
      <div className="page-shell">

        {/* Page introduction */}
        <div className="max-w-3xl">
          <div className="page-eyebrow">Data & documentation</div>

          <h1 className="page-heading">
            Know what is
            <br />
            <span className="text-rust">behind the map.</span>
          </h1>

          <p className="page-lede">
            Explore the datasets used in this atlas, understand the
            mapped landslide categories, and learn how to interpret
            the information shown on the map.
          </p>
        </div>

        {/* Overview */}
        <div className="mt-12 grid grid-cols-1 sm:grid-cols-3 gap-5">
          <div className="surface-card p-6">
            <Database className="text-rust" size={21} />
            <h2 className="mt-5 font-semibold">Inventory</h2>
            <p className="mt-2 text-sm text-ink-soft leading-6">
              The atlas brings together 5,580 mapped landslide
              polygon and multipolygon features from the regional
              inventory.
            </p>
          </div>

          <div className="surface-card p-6">
            <MapPinned className="text-rust" size={21} />
            <h2 className="mt-5 font-semibold">Coverage</h2>
            <p className="mt-2 text-sm text-ink-soft leading-6">
              The regional inventory covers Kalimpong, Darjeeling,
              the four districts of Sikkim and Jalpaiguri.
            </p>
          </div>

          <div className="surface-card p-6">
            <FileText className="text-rust" size={21} />
            <h2 className="mt-5 font-semibold">Attributes</h2>
            <p className="mt-2 text-sm text-ink-soft leading-6">
              Feature information reflects the attributes supplied
              with each source record. Missing classifications are
              shown as unclassified.
            </p>
          </div>
        </div>

        {/* Understanding landslide types */}
        <div className="mt-16">
          <div className="page-eyebrow">Reading the map</div>

          <h2 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight">
            Understanding the landslide types
          </h2>

          <p className="mt-3 max-w-3xl text-sm leading-7 text-ink-soft">
            Each polygon on the map represents a mapped landslide
            feature in the inventory. The colours indicate the
            landslide classification recorded in the source data.
            These categories describe different types of slope
            movement and material displacement.
          </p>

          <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {LANDSLIDE_TYPES.map((type) => (
              <article
                key={type.name}
                className="surface-card p-5 sm:p-6"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="h-4 w-4 rounded-sm shrink-0"
                    style={{ backgroundColor: type.color }}
                  />
                  <h3 className="font-semibold text-ink">
                    {type.name}
                  </h3>
                </div>

                <p className="mt-3 text-sm leading-6 text-ink-soft">
                  {type.description}
                </p>
              </article>
            ))}
          </div>

          <div className="mt-6 rounded-xl bg-[#f0f1ed] p-5 sm:p-6">
            <h3 className="font-semibold text-ink">
              What does the inventory tell us?
            </h3>
            <p className="mt-2 text-sm leading-7 text-ink-soft">
              The inventory helps visualise the locations and mapped
              extents of recorded landslide features across the
              region. It allows users to explore their spatial
              distribution and inspect the attributes available for
              individual records. It is a compilation of mapped
              features, rather than a record of every landslide
              event that has occurred.
            </p>
          </div>
        </div>

        {/* Methodology */}
        <div className="mt-16">
          <div className="page-eyebrow">Our approach</div>

          <h2 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight">
            How the atlas is put together
          </h2>

          <p className="mt-3 max-w-3xl text-sm leading-7 text-ink-soft">
            The atlas brings together existing spatial records and
            makes them accessible through a common geographical
            interface. The process involves four broad stages.
          </p>

          <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {METHODOLOGY_STAGES.map((stage) => {
              const Icon = stage.icon;

              return (
                <article
                  key={stage.number}
                  className="surface-card p-5 sm:p-6"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-rust">
                      {stage.number}
                    </span>

                    <Icon size={21} className="text-rust" />
                  </div>

                  <h3 className="mt-6 font-semibold text-ink">
                    {stage.title}
                  </h3>

                  <p className="mt-3 text-sm leading-6 text-ink-soft">
                    {stage.description}
                  </p>
                </article>
              );
            })}
          </div>

          <p className="mt-5 text-xs leading-6 text-ink-muted">
            Source datasets may differ in their original collection
            methods, spatial coverage and attribute structure.
            The atlas presents these records for exploration while
            retaining the information available in the source data.
          </p>
        </div>

        {/* Dataset register */}
        <div className="mt-16">
          <div className="page-eyebrow">Dataset register</div>

          <h2 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight">
            Inventory in the atlas
          </h2>

          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-5">
            {ATLAS_DATASETS_META.map((ds) => (
              <article
                key={ds.id}
                className="surface-card p-5 sm:p-6"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-semibold text-ink">
                      {ds.name}
                    </h3>

                    <p className="mt-1 text-xs text-ink-muted">
                      {ds.geometryLabel}
                    </p>
                  </div>

                  <span className="rounded-full bg-[#f8e9e7] px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-rust">
                    Inventory
                  </span>
                </div>

                <div className="mt-5 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <div className="font-mono text-2xl tabular-nums text-ink">
                      {ds.featureCount.toLocaleString()}
                    </div>

                    <div className="mt-1 text-xs text-ink-muted">
                      {ds.countUnit}
                    </div>
                  </div>

                  <div className="max-w-[65%] text-right">
                    <div className="text-[10px] uppercase tracking-wider text-ink-muted">
                      Source file
                    </div>

                    <div className="mt-1 break-all font-mono text-[11px] text-ink-soft">
                      {ds.expectedFile}
                    </div>
                  </div>
                </div>

                {ds.statusNote && (
                  <p className="mt-4 text-xs leading-5 text-ink-muted">
                    {ds.statusNote}
                  </p>
                )}

                {/* District-wise inventory distribution */}
                <div className="mt-6 pt-5 border-t border-black/10">
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                      Distribution by district
                    </h4>

                    <span className="text-[10px] text-ink-muted">
                      Number of features
                    </span>
                  </div>

                  <div className="mt-5 space-y-4">
                    {DISTRICT_COUNTS.map((district) => (
                      <div key={district.name}>
                        <div className="flex justify-between items-center mb-1.5">
                          <span className="text-sm text-ink">
                            {district.name}
                          </span>

                          <span className="font-mono text-xs text-ink-muted tabular-nums">
                            {district.count.toLocaleString()}
                          </span>
                        </div>

                        <div className="h-2 rounded-full bg-[#e9e9e5] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-rust"
                            style={{
                              width: `${(district.count / 1529) * 100}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="mt-5 text-xs leading-5 text-ink-muted">
                    District counts are based on the district
                    attribute in the master inventory. The figures
                    add up to{' '}
                    {DISTRICT_COUNTS.reduce(
                      (total, district) => total + district.count,
                      0
                    ).toLocaleString()}{' '}
                    features.
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* BHUKOSH source */}
        <div className="mt-16">
          <div className="page-eyebrow">External data source</div>

          <h2 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight">
            Data acknowledgement
          </h2>

          <article className="surface-card mt-6 p-6 sm:p-8">
            <div className="flex items-start gap-4">
              <div className="shrink-0 rounded-xl bg-[#f8e9e7] p-3">
                <Database className="text-rust" size={23} />
              </div>

              <div className="min-w-0">
                <h3 className="text-lg font-semibold text-ink">
                  BHUKOSH Geoportal
                </h3>

                <p className="mt-1 text-sm text-ink-muted">
                  Geological Survey of India (GSI)
                </p>

                <p className="mt-4 text-sm leading-7 text-ink-soft">
                  BHUKOSH, Geological Survey of India,
                  Government of India, Kolkata, India.
                </p>

                <div className="mt-4 rounded-lg bg-[#f5f5f1] p-4">
                  <div className="text-[10px] uppercase tracking-wider text-ink-muted">
                    Data download date
                  </div>

                  <p className="mt-1 text-sm font-medium text-ink">
                    26 December 2026
                  </p>
                </div>

                <p className="mt-4 text-xs leading-6 text-ink-muted">
                  The BHUKOSH dataset is acknowledged as a source
                  of geospatial data used in this atlas. Source
                  records retain their original attributes wherever
                  available.
                </p>

                <a
                  href="https://bhukosh.gsi.gov.in/Bhukosh/Public"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 mt-5 text-sm font-semibold text-rust hover:underline"
                >
                  Visit BHUKOSH Geoportal
                  <ExternalLink size={15} />
                </a>
              </div>
            </div>
          </article>
        </div>

        {/* Limitations */}
        <div className="mt-20 rounded-2xl bg-[#e9ede9] p-6 sm:p-9">
          <div className="page-eyebrow">Scope & caution</div>

          <h2 className="mt-3 text-2xl sm:text-3xl font-semibold tracking-tight">
            Understanding the limitations
          </h2>

          <p className="mt-3 max-w-2xl text-sm leading-7 text-ink-soft">
            The atlas represents available mapped records. It should
            be interpreted as a spatial inventory, not as a complete
            account of landslide activity or a measure of current risk.
          </p>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-7">
            <div>
              <h3 className="font-semibold text-ink">
                Inventory completeness
              </h3>

              <p className="mt-2 text-sm leading-6 text-ink-soft">
                The mapped polygons represent records in the source
                inventory. They may not include every landslide that
                has occurred.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-ink">
                Attribute interpretation
              </h3>

              <p className="mt-2 text-sm leading-6 text-ink-soft">
                The classifications and other attributes reflect
                information supplied with the source records. They
                do not independently establish the cause of a
                landslide or its future probability.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-ink">
                Proximity is not risk
              </h3>

              <p className="mt-2 text-sm leading-6 text-ink-soft">
                Distance from a selected location to a mapped
                landslide is a spatial measurement, not an engineering
                assessment or statement about property safety.
              </p>
            </div>

            <div>
              <h3 className="font-semibold text-ink">
                Different source scopes
              </h3>

              <p className="mt-2 text-sm leading-6 text-ink-soft">
                Datasets may differ in origin, coverage, collection
                methods and attributes. They should not be assumed
                to have been collected using identical methods.
              </p>
            </div>
          </div>
        </div>

      </div>
    </section>
  );
}
