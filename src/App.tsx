import KoiPondCanvas from './components/KoiPondCanvas';
import PondMarkers from './components/PondMarkers';
import { Resume } from './components/Resume';
import { Contact, Footer, Header, Hero, Projects } from './components/Sections';
import { site } from './config';

export default function App() {
  return (
    <>
      <KoiPondCanvas />
      <div className="relative z-[2] flex min-h-screen flex-col">
        <Header />
        <main className="flex-1">
          <Hero avatarSrc={site.avatarSrc} />
          <Projects />
          <Resume />
          <Contact />
        </main>
        <Footer />
      </div>
      <PondMarkers />
    </>
  );
}
