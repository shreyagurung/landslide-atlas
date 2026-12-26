import { ArrowRight, MapPin, MousePointer2, ScanSearch, ShieldAlert } from 'lucide-react';

interface GuidePageProps { onOpenAtlas: () => void; }

const STEPS = [
  { icon: MapPin, number: '01', title: 'Choose a region', body: 'Start with Kalimpong, Darjeeling or a district in Sikkim. The map moves to the selected area.' },
  { icon: MousePointer2, number: '02', title: 'Inspect a mapped feature', body: 'Select a landslide polygon to see the attributes available in its source record.' },
  { icon: ScanSearch, number: '03', title: 'Explore a locality', body: 'Search for a place or enter coordinates. View nearby mapped landslides and their distance from the selected point.' },
];

export function GuidePage({ onOpenAtlas }: GuidePageProps) {
  return (
    <section className="bg-paper">
      <div className="page-shell">
        <div className="max-w-3xl">
          <div className="page-eyebrow">A quick field guide</div>
          <h1 className="page-heading">Explore the map.<br /><span className="text-rust">Understand the records.</span></h1>
          <p className="page-lede">Use this atlas to explore where landslides have been mapped, inspect individual records and understand proximity to a place you select.</p>
          <button type="button" onClick={onOpenAtlas} className="red-button mt-7">Open the atlas <ArrowRight size={16} /></button>
        </div>

        <div className="mt-14 grid grid-cols-1 md:grid-cols-3 gap-5">
          {STEPS.map(({ icon: Icon, number, title, body }) => (
            <article key={number} className="surface-card p-6 sm:p-7">
              <div className="flex items-center justify-between"><span className="font-mono text-xs text-rust">{number}</span><span className="w-10 h-10 rounded-xl bg-[#f8e9e7] text-rust grid place-items-center"><Icon size={19} /></span></div>
              <h2 className="mt-7 text-xl font-semibold tracking-tight text-ink">{title}</h2>
              <p className="mt-3 text-sm leading-7 text-ink-soft">{body}</p>
            </article>
          ))}
        </div>

        <div className="accent-card mt-6 p-6 sm:p-8 grid grid-cols-1 md:grid-cols-[auto_1fr] gap-5 items-start">
          <div className="w-11 h-11 rounded-xl bg-[#b8322a] grid place-items-center"><ShieldAlert size={21} /></div>
          <div><h2 className="text-lg font-semibold">Read proximity with care</h2><p className="mt-2 max-w-3xl text-sm leading-7 text-[#c4cec6]">Nearby mapped landslides show spatial proximity only. This atlas does not predict future events, provide real-time warnings or assess whether a home or site is safe. An area without a mapped record is not necessarily free from landslide risk.</p></div>
        </div>
      </div>
    </section>
  );
}
