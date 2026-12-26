import { ArrowUpRight } from 'lucide-react';
import type { AtlasPage } from './Header';

interface FooterProps { onNavigate: (page: AtlasPage) => void; }

export function Footer({ onNavigate }: FooterProps) {
  const go = (page: AtlasPage) => { onNavigate(page); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand">
          <div className="footer-kicker"><span /> SAVE THE HILLS · FIELD ATLAS</div>
          <button type="button" onClick={() => go('atlas')} className="footer-title">Landslide Atlas</button>
          <p>Exploring mapped landslides across Kalimpong, Darjeeling and Sikkim.</p>
        </div>
        <div className="footer-links">
          <span className="footer-label">Explore</span>
          <button onClick={() => go('atlas')}>Interactive atlas <ArrowUpRight size={14} /></button>
          <button onClick={() => go('guide')}>How to use <ArrowUpRight size={14} /></button>
          <button onClick={() => go('sources')}>Data & sources <ArrowUpRight size={14} /></button>
        </div>
        <div className="footer-note">
          <span className="footer-label">About this atlas</span>
          <p>A spatial resource for exploring the regional landslide inventory. Mapped proximity is not a measure of hazard or property safety.</p>
        </div>
      </div>
      <div className="footer-bottom"><span>Kalimpong · Darjeeling · Sikkim</span><span>Made with Save the Hills</span></div>
    </footer>
  );
}
