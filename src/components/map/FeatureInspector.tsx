import { X } from 'lucide-react';
import type { SelectedAtlasFeature } from '../../types/atlas';

interface FeatureInspectorProps {
  feature: SelectedAtlasFeature | null;
  onClose: () => void;
}

/**
 * On-demand feature information drawer.
 * Remains unmounted until a user selects a feature or layer reference on the map.
 */
export function FeatureInspector({ feature, onClose }: FeatureInspectorProps) {
  if (!feature) return null;

  return (
    <aside
      aria-label="Selected feature information"
      className="
        fixed sm:absolute z-20
        inset-x-0 bottom-0 sm:inset-x-auto sm:top-4 sm:right-4 sm:bottom-auto
        w-full sm:w-[340px] max-h-[75vh] sm:max-h-[calc(100%-2rem)]
        bg-paper border-t sm:border border-rule
        flex flex-col
      "
    >
      <div className="px-5 pt-4 pb-3.5 border-b border-rule flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[11px] font-mono text-ink-muted">
            {feature.datasetName} · {feature.geometryLabel}
          </div>
          <h3 className="mt-1 font-serif text-2xl font-medium text-ink leading-tight">
            {feature.title}
          </h3>
          <p className="mt-0.5 text-xs text-ink-soft">{feature.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close feature information"
          className="w-8 h-8 flex items-center justify-center text-ink-muted hover:text-ink hover:bg-paper-soft transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="px-5 py-4 overflow-y-auto atlas-scroll">
        <p className="text-[13px] text-ink-soft leading-relaxed mb-4">
          {feature.note}
        </p>

        <dl className="divide-y divide-rule border-t border-b border-rule">
          {feature.fields.map((field) => (
            <div
              key={field.label}
              className="py-2.5 grid grid-cols-[112px_1fr] gap-3 items-baseline"
            >
              <dt className="text-xs text-ink-muted">{field.label}</dt>
              <dd
                className={`text-xs text-ink leading-snug break-words ${
                  field.mono ? 'font-mono tabular-nums' : ''
                }`}
              >
                {field.value}
              </dd>
            </div>
          ))}
        </dl>

        {feature.isPlaceholder && (
          <p className="mt-4 text-[11px] text-ink-muted leading-relaxed">
            Placeholder summary shown prior to local GeoJSON import. No individual event coordinates or site descriptions are fabricated.
          </p>
        )}
      </div>
    </aside>
  );
}
