import { useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';

export type AtlasPage = 'atlas' | 'guide' | 'methodology' | 'sources';

interface HeaderProps {
  activePage: AtlasPage;
  onNavigate: (page: AtlasPage) => void;
  onResetMapView: () => void;
}

const NAV_ITEMS: Array<{ id: AtlasPage; label: string }> = [
  { id: 'atlas', label: 'Explore' },
  { id: 'guide', label: 'How to use' },
  { id: 'sources', label: 'Data & sources' },
];

export function Header({ activePage, onNavigate, onResetMapView }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const handleSelect = (page: AtlasPage) => {
    onNavigate(page);
    setMenuOpen(false);
  };

  return (
    <header className="site-header sticky top-0 z-40">
      <div className="site-header-inner">
        <button type="button" onClick={() => handleSelect('atlas')} className="brand-lockup" aria-label="Landslide Atlas home">
          <img
  src="public/images/sth-logo.png"
  alt=""
  className="brand-mark-image"
/>
          <span className="brand-name">Landslide <b>Atlas</b><small>Eastern Himalaya</small></span>
        </button>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-2">
          {NAV_ITEMS.map((item) => {
            const active = activePage === item.id || (item.id === 'sources' && activePage === 'methodology');
            return <button key={item.id} type="button" onClick={() => handleSelect(item.id)} aria-current={active ? 'page' : undefined} className={`nav-link ${active ? 'is-active' : ''}`}>{item.label}</button>;
          })}
        </nav>

        <div className="flex items-center gap-2">
          {activePage === 'atlas' ? (
            <button type="button" onClick={onResetMapView} className="header-action hidden sm:inline-flex">Reset view</button>
          ) : (
            <button type="button" onClick={() => handleSelect('atlas')} className="header-action header-action-red hidden sm:inline-flex">Open atlas <ArrowUpRight size={15} /></button>
          )}
          <button type="button" onClick={() => setMenuOpen((v) => !v)} aria-label={menuOpen ? 'Close menu' : 'Open menu'} aria-expanded={menuOpen} className="md:hidden mobile-menu-button">{menuOpen ? <X size={20} /> : <Menu size={20} />}</button>
        </div>
      </div>
      {menuOpen && <nav aria-label="Mobile navigation" className="mobile-nav md:hidden">{NAV_ITEMS.map((item) => <button key={item.id} type="button" onClick={() => handleSelect(item.id)} className={activePage === item.id ? 'is-active' : ''}>{item.label}</button>)}</nav>}
    </header>
  );
}
