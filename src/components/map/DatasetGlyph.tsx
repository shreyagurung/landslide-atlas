import type { AtlasDatasetMeta } from '../../types/atlas';

export function DatasetGlyph({
  glyph,
  color,
  muted = false,
}: {
  glyph: AtlasDatasetMeta['glyph'];
  color: string;
  muted?: boolean;
}) {
  const stroke = muted ? '#9aa3a0' : color;
  if (glyph === 'point') {
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="shrink-0">
        <circle cx="7" cy="7" r="3.5" fill={muted ? 'none' : stroke} stroke={stroke} strokeWidth="1.25" />
      </svg>
    );
  }
  if (glyph === 'polygon') {
    return (
      <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="shrink-0">
        <polygon
          points="3,3.5 11,2.5 12,10.5 2.5,11.5"
          fill={muted ? 'none' : stroke}
          fillOpacity={muted ? 0 : 0.14}
          stroke={stroke}
          strokeWidth="1.25"
        />
      </svg>
    );
  }
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" className="shrink-0">
      <circle cx="7" cy="7" r="4.5" fill="none" stroke={stroke} strokeWidth="1.25" />
      <circle cx="7" cy="7" r="1.5" fill={muted ? 'none' : stroke} />
    </svg>
  );
}
