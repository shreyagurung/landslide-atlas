import { forwardRef, useImperativeHandle, useState } from 'react';
import { ATLAS_DATASETS_META } from '../../data/layers';
import type {
  AtlasLayerId,
  AtlasRegionId,
  SelectedAtlasFeature,
} from '../../types/atlas';
import { AtlasMapViewport } from './AtlasMapViewport';
import { DatasetGlyph } from './DatasetGlyph';
import { FeatureInspector } from './FeatureInspector';

export interface AtlasWorkspaceHandle {
  resetView: () => void;
}

interface AtlasWorkspaceProps {
  onOpenGuide: () => void;
  onOpenSources: () => void;
}

function createDefaultVisibility(): Record<AtlasLayerId, boolean> {
  const map: Record<AtlasLayerId, boolean> = {};

  for (const dataset of ATLAS_DATASETS_META) {
    map[dataset.id] = dataset.defaultVisible;
  }

  return map;
}

const REGION_INVENTORIES: Record<AtlasRegionId, AtlasLayerId[]> = {
  kalimpong: ['kalimpong-inventory'],
  darjeeling: ['kalimpong-inventory'],
  sikkim: ['kalimpong-inventory'],
  'north-sikkim': ['kalimpong-inventory'],
  'south-sikkim': ['kalimpong-inventory'],
  'east-sikkim': ['kalimpong-inventory'],
  'west-sikkim': ['kalimpong-inventory'],
};

export const AtlasWorkspace = forwardRef<
  AtlasWorkspaceHandle,
  AtlasWorkspaceProps
>(function AtlasWorkspace({ onOpenGuide, onOpenSources }, ref) {
  const [visibility, setVisibility] =
    useState<Record<AtlasLayerId, boolean>>(createDefaultVisibility);

  const [selectedFeature, setSelectedFeature] =
    useState<SelectedAtlasFeature | null>(null);

  const [resetVersion, setResetVersion] = useState(0);

  const handleReset = () => {
    setVisibility(createDefaultVisibility());
    setSelectedFeature(null);
    setResetVersion((value) => value + 1);
  };

  useImperativeHandle(ref, () => ({
    resetView: handleReset,
  }));

  const toggleDataset = (id: AtlasLayerId) => {
    setVisibility((previous) => {
      const next = !previous[id];

      if (!next && selectedFeature?.datasetId === id) {
        setSelectedFeature(null);
      }

      return {
        ...previous,
        [id]: next,
      };
    });
  };

  const handleRegionChange = (region: AtlasRegionId) => {
    const requiredLayers = REGION_INVENTORIES[region];

    setVisibility((previous) => {
      const next = { ...previous };

      for (const layerId of requiredLayers) {
        next[layerId] = true;
      }

      return next;
    });
  };

  const allVisible = ATLAS_DATASETS_META.every(
    (dataset) => visibility[dataset.id],
  );

  return (
    <section
      aria-label="Landslide Atlas interactive map"
      className="flex flex-col flex-1 bg-paper"
    >
      <div className="max-w-[1440px] w-full mx-auto px-3 sm:px-8 pt-5 sm:pt-8 pb-3 sm:pb-5 flex flex-col md:flex-row md:items-end justify-between gap-3 sm:gap-4">
        <div className="max-w-2xl">
          <div className="page-eyebrow">Regional landslide inventory</div>
          <p className="mt-2 sm:mt-3 text-[13px] sm:text-[15px] text-ink-soft leading-relaxed">
            Explore mapped landslide polygons across Kalimpong,
            Darjeeling and Sikkim. Compare their landscape
            characteristics, inspect individual records, or measure
            proximity to a selected locality.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenGuide}
          className="red-button self-start md:self-auto whitespace-nowrap text-xs sm:text-sm"
        >
          How to use this atlas <span aria-hidden="true">↗</span>
        </button>
      </div>

      <div className="max-w-[1440px] w-full mx-auto px-3 sm:px-8 pb-3 sm:pb-8 flex-1 flex flex-col">
        <div className="atlas-workspace-frame flex-1 flex flex-col relative min-h-0">
          <div
            role="group"
            aria-label="Dataset visibility controls"
            className="atlas-map-toolbar px-3 sm:px-6 py-2 sm:py-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2"
          >
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 sm:gap-x-7 gap-y-1">
              {ATLAS_DATASETS_META.map((dataset) => {
                const active = visibility[dataset.id];

                return (
                  <button
                    key={dataset.id}
                    type="button"
                    onClick={() => toggleDataset(dataset.id)}
                    aria-pressed={active}
                    className={`inline-flex max-w-full items-center gap-2 rounded-lg px-1.5 sm:px-3 py-2 text-left transition-colors cursor-pointer ${
                      active
                        ? 'text-ink'
                        : 'text-ink-muted hover:text-ink-soft'
                    }`}
                  >
                    <DatasetGlyph
                      glyph={dataset.glyph}
                      color={dataset.color}
                      muted={!active}
                    />

                    <span
                      className={`text-[12px] sm:text-[13px] ${
                        active
                          ? 'font-medium'
                          : 'line-through decoration-rule-strong'
                      }`}
                    >
                      {dataset.name}
                    </span>

                    <span className="font-mono text-[10px] sm:text-[11px] text-ink-muted tabular-nums whitespace-nowrap">
                      {dataset.featureCount.toLocaleString()} {dataset.countUnit}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-3 sm:gap-4 text-[11px] sm:text-xs text-ink-muted shrink-0 ml-auto">
              {!allVisible && (
                <button
                  type="button"
                  onClick={() => setVisibility(createDefaultVisibility())}
                  className="text-ink hover:text-forest underline underline-offset-4 whitespace-nowrap cursor-pointer"
                >
                  Restore defaults
                </button>
              )}

              <button
                type="button"
                onClick={onOpenSources}
                className="hover:text-ink underline underline-offset-4 whitespace-nowrap cursor-pointer"
              >
                Data notes
              </button>
            </div>
          </div>

          <div className="relative flex-1 flex flex-col min-h-0">
            <AtlasMapViewport
              datasets={ATLAS_DATASETS_META}
              visibility={visibility}
              selectedFeature={selectedFeature}
              onSelectFeature={setSelectedFeature}
              onRegionChange={handleRegionChange}
              resetVersion={resetVersion}
            />

            <FeatureInspector
              feature={selectedFeature}
              onClose={() => setSelectedFeature(null)}
            />
          </div>
        </div>
      </div>
    </section>
  );
});
