import { useRef, useState } from 'react';
import { Footer } from './components/layout/Footer';
import { Header, type AtlasPage } from './components/layout/Header';
import { AtlasWorkspace, type AtlasWorkspaceHandle } from './components/map/AtlasSection';
import { GuidePage } from './components/sections/GuidePage';
import { SourcesSection } from './components/sections/SourcesSection';

export default function App() {
  const [activePage, setActivePage] = useState<AtlasPage>('atlas');
  const atlasRef = useRef<AtlasWorkspaceHandle | null>(null);
  const navigate = (page: AtlasPage) => { setActivePage(page); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      <Header activePage={activePage} onNavigate={navigate} onResetMapView={() => atlasRef.current?.resetView()} />
      <main className="flex-1 flex flex-col">
        {activePage === 'atlas' && <AtlasWorkspace ref={atlasRef} onOpenGuide={() => navigate('guide')} onOpenSources={() => navigate('sources')} />}
        {activePage === 'guide' && <GuidePage onOpenAtlas={() => navigate('atlas')} />}
        {activePage === 'methodology' && <><SourcesSection /> </>}
        {activePage === 'sources' && <><SourcesSection /></>}
      </main>
      <Footer onNavigate={navigate} />
    </div>
  );
}
