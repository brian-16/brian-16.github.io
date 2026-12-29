import { useEffect, useRef, useState } from 'react';
import { site } from '../config';
import { projects } from '../data/projects';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { pondLink, usePondLink } from '../pond/link';
import FieldNotes from './FieldNotes';
import Portrait from './Portrait';
import { Container, PixelButton, SectionTitle, StonePlaque } from './ui';

const NAV = [
  { id: 'projects', label: 'PROJECTS' },
  { id: 'resume', label: 'RESUME' },
  { id: 'contact', label: 'CONTACT' },
] as const;

/** Which nav section is under the middle band of the viewport (null while in the hero). */
function useActiveSection(ids: readonly string[]): string | null {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => seen.set(e.target.id, e.isIntersecting));
        setActive(ids.find((id) => seen.get(id)) ?? null);
      },
      { rootMargin: '-45% 0px -50% 0px' },
    );
    ids.forEach((id) => { const el = document.getElementById(id); if (el) io.observe(el); });
    return () => io.disconnect();
  }, [ids]);
  return active;
}

const NAV_IDS = NAV.map((n) => n.id);

export function Header() {
  const active = useActiveSection(NAV_IDS);
  return (
    <header data-pond-top-inset className="sticky top-0 z-10 border-b border-ink bg-[rgba(8,24,21,0.9)] shadow-[0_3px_0_rgba(0,0,0,0.3)]">
      <Container className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 py-3.5 sm:justify-between">
        <a href="#top" className="whitespace-nowrap font-pixel text-xs text-cream no-underline [text-shadow:2px_2px_0_#0b1f1a] sm:text-sm">
          {site.logo.split('_')[0]}
          <span className="text-koi motion-safe:animate-[blink_1s_steps(1)_infinite]">_</span>
          {site.logo.split('_').slice(1).join('_')}
        </a>
        <nav aria-label="Main" className="flex gap-2">
          {NAV.map(({ id, label }) => (
            <a
              key={id}
              href={`#${id}`}
              aria-current={active === id ? 'location' : undefined}
              className={`border px-2.5 py-2 font-pixel text-[9px] no-underline shadow-[2px_2px_0_#0b1f1a] transition-colors duration-100 ease-[steps(1)] hover:bg-foam hover:text-ink sm:px-3 sm:text-[10px] ${
                active === id ? 'border-koi bg-[rgba(255,107,53,0.16)] text-cream' : 'border-foam text-cream'
              }`}
            >
              {label}
            </a>
          ))}
        </nav>
      </Container>
    </header>
  );
}

export function Hero({ avatarSrc = site.avatarSrc }: { avatarSrc?: string }) {
  const [first, ...rest] = site.name.split(' ');
  return (
    <section id="top" className="flex min-h-[calc(100svh-64px)] items-center py-12">
      <Container>
        <StonePlaque
          seed={3}
          tone="strong"
          className="flex flex-col items-start gap-6 p-6 sm:flex-row sm:items-center sm:gap-9 sm:p-9"
        >
          <Portrait src={avatarSrc} alt={site.avatarAlt} caption={false} />
          <div className="min-w-0">
            <h1 className="mb-4 font-pixel text-[clamp(24px,5.6vw,48px)] font-normal leading-tight text-cream [text-shadow:3px_3px_0_#e8502a,6px_6px_0_#0b1f1a]">
              {first}
              <br />
              {rest.join(' ')}
            </h1>
            <p className="mb-3 font-pixel text-[11px] leading-relaxed text-koi [text-shadow:2px_2px_0_#0b1f1a] sm:text-[13px]">
              {site.headline}
            </p>
            <p className="mb-5 max-w-[42ch] text-[23px] leading-snug text-lotus">{site.tagline}</p>
            <ul aria-label="Focus areas" className="mb-6 flex flex-wrap gap-2">
              {site.focus.map((f) => (
                <li
                  key={f}
                  className="border border-ink bg-[rgba(95,158,68,0.22)] px-2.5 py-1.5 text-[19px] leading-none text-moss-lt shadow-[2px_2px_0_#0b1f1a]"
                >
                  {f}
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-3">
              <PixelButton href="#projects">PROJECTS</PixelButton>
              <PixelButton href={site.contact.github} variant="foam" external>GITHUB</PixelButton>
              <PixelButton href="#contact" variant="cream">CONTACT</PixelButton>
            </div>
          </div>
        </StonePlaque>
      </Container>
    </section>
  );
}

/** Small pixel chevron; points right when closed, left when its notes are open. */
function Chevron({ open }: { open: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 4 7" width={8} height={14} shapeRendering="crispEdges" className={`shrink-0 fill-current [filter:drop-shadow(1px_1px_0_#0b1f1a)] ${open ? 'rotate-180' : ''}`}>
      <rect x="0" y="0" width="1" height="1" /><rect x="1" y="1" width="1" height="1" /><rect x="2" y="2" width="1" height="1" />
      <rect x="3" y="3" width="1" height="1" /><rect x="2" y="4" width="1" height="1" /><rect x="1" y="5" width="1" height="1" />
      <rect x="0" y="6" width="1" height="1" />
    </svg>
  );
}

const rectOf = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
};

export function Projects() {
  const { hovered, selected } = usePondLink();
  const reduced = useReducedMotion();
  const notesRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef(new Map<string, HTMLButtonElement>());
  const activeIndex = projects.findIndex((p) => p.id === selected);
  const active = activeIndex >= 0 ? projects[activeIndex] : null;

  // bring the notes into view when a project opens (from a row or a pond marker)
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;
  useEffect(() => {
    if (!selected) return;
    requestAnimationFrame(() =>
      notesRef.current?.scrollIntoView({ block: 'nearest', behavior: reducedRef.current ? 'auto' : 'smooth' }),
    );
  }, [selected]);

  const close = () => {
    const id = pondLink.get().selected;
    pondLink.select(null);
    if (id) rowRefs.current.get(id)?.focus();
  };

  return (
    <section
      id="projects"
      className="py-14"
      onKeyDown={(e) => { if (e.key === 'Escape' && selected) close(); }}
    >
      <Container dock>
        <SectionTitle index="01" seed={11}>PROJECTS</SectionTitle>
        <div className={`grid items-start gap-6 ${active ? 'md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]' : ''}`}>
          {/* each row is its own solid box so it stays readable over the water */}
          <ul className={`flex flex-col gap-3 ${active ? '' : 'md:max-w-[680px]'}`}>
            {projects.map((p, i) => {
              const isOpen = p.id === selected;
              const lit = isOpen || p.id === hovered;
              const enter = (el: Element) => pondLink.hover(p.id, rectOf(el));
              return (
                <li key={p.id}>
                  <button
                    ref={(el) => { if (el) rowRefs.current.set(p.id, el); else rowRefs.current.delete(p.id); }}
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls="field-notes"
                    onClick={() => pondLink.select(isOpen ? null : p.id)}
                    onPointerEnter={(e) => enter(e.currentTarget)}
                    onPointerLeave={() => pondLink.unhover(p.id)}
                    onFocus={(e) => enter(e.currentTarget)}
                    onBlur={() => pondLink.unhover(p.id)}
                    className={`flex w-full items-center gap-4 border-2 bg-slate px-4 py-4 text-left shadow-[3px_3px_0_#0b1f1a] transition-transform duration-150 ease-[steps(3)] focus-visible:outline-none ${
                      isOpen ? 'translate-x-1.5 border-koi text-cream' : lit ? 'translate-x-1.5 border-foam text-cream' : 'border-moss text-foam'
                    }`}
                  >
                    <span
                      className={`border border-ink px-1.5 py-1 font-pixel text-[9px] leading-none text-ink shadow-[2px_2px_0_#0b1f1a] ${
                        isOpen ? 'bg-koi' : lit ? 'bg-foam' : 'bg-moss'
                      }`}
                    >
                      {String(i + 1).padStart(2, '0')}
                    </span>
                    <span className="min-w-0 flex-1 [text-shadow:2px_2px_0_#0b1f1a]">
                      <span className={`block font-pixel text-[12px] leading-relaxed sm:text-[13px] ${isOpen ? 'text-koi' : 'text-cream'}`}>
                        {p.title}
                      </span>
                      <span className="block truncate text-[20px] leading-tight text-lotus">{p.role}</span>
                    </span>
                    <Chevron open={isOpen} />
                  </button>
                </li>
              );
            })}
          </ul>

          <div id="field-notes" ref={notesRef} hidden={!active} className="scroll-mt-24">
            {active && <FieldNotes key={active.id} project={active} index={activeIndex} onClose={close} />}
          </div>
        </div>
      </Container>
    </section>
  );
}

export function Contact() {
  const { blurb, email, github, linkedin } = site.contact;
  return (
    <section id="contact" className="pb-6 pt-12">
      <Container>
        <SectionTitle index="03" seed={13}>CONTACT</SectionTitle>
        <StonePlaque seed={41} className="p-5 sm:p-6">
          <p className="mb-4 max-w-[52ch] text-[22px] leading-snug text-lotus">{blurb}</p>
          <div className="flex flex-wrap gap-3">
            <PixelButton href={`mailto:${email}`}>EMAIL</PixelButton>
            <PixelButton href={github} variant="foam" external>GITHUB</PixelButton>
            <PixelButton href={linkedin} variant="cream" external>LINKEDIN</PixelButton>
          </div>
        </StonePlaque>
      </Container>
    </section>
  );
}

export function Footer() {
  return (
    <footer className="pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-6">
      <Container className="text-[18px] text-stone [text-shadow:1px_1px_0_#0b1f1a]">
        &copy; {new Date().getFullYear()} {site.name}
      </Container>
    </footer>
  );
}
