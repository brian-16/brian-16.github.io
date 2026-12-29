import { Suspense, useRef, useState, type KeyboardEvent } from 'react';
import type { Project } from '../data/projects';
import { PREVIEWS } from './previews';
import { PixelButton, StonePlaque } from './ui';

const TABS = [
  { id: 'overview', label: 'OVERVIEW' },
  { id: 'preview', label: 'PREVIEW' },
  { id: 'notes', label: 'NOTES' },
] as const;
type TabId = (typeof TABS)[number]['id'];

interface FieldNotesProps {
  project: Project;
  index: number;
  onClose: () => void;
}

/** The single docked panel that shows whichever project is selected. */
export default function FieldNotes({ project, index, onClose }: FieldNotesProps) {
  const [tab, setTab] = useState<TabId>('overview');
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const Preview = project.preview ? PREVIEWS[project.preview] : null;
  const enabled = TABS.filter((t) => t.id !== 'preview' || Preview);
  const base = `notes-${project.id}`;

  // WAI-ARIA tabs: arrows / Home / End move between enabled tabs
  const onTabKey = (e: KeyboardEvent) => {
    const at = enabled.findIndex((t) => t.id === tab);
    const next =
      e.key === 'ArrowRight' ? (at + 1) % enabled.length
      : e.key === 'ArrowLeft' ? (at - 1 + enabled.length) % enabled.length
      : e.key === 'Home' ? 0
      : e.key === 'End' ? enabled.length - 1
      : -1;
    if (next < 0) return;
    e.preventDefault();
    const id = enabled[next].id;
    setTab(id);
    tabRefs.current[TABS.findIndex((t) => t.id === id)]?.focus();
  };

  return (
    <StonePlaque as="article" seed={50 + index * 7} aria-labelledby={`${base}-title`} className="p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 border border-ink bg-moss px-1.5 py-1 font-pixel text-[9px] leading-none text-ink">
          {String(index + 1).padStart(2, '0')}
        </span>
        <div className="min-w-0 flex-1">
          <h3 id={`${base}-title`} className="font-pixel text-[13px] font-normal leading-relaxed text-cream [text-shadow:2px_2px_0_#0b1f1a]">
            {project.title}
          </h3>
          <p className="text-[20px] leading-tight text-lotus">{project.role}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close field notes"
          className="border border-foam/60 px-2 py-1.5 font-pixel text-[9px] leading-none text-foam hover:bg-foam hover:text-ink"
        >
          X
        </button>
      </div>

      <ul aria-label="Stack" className="mt-3 flex flex-wrap gap-1.5">
        {project.stack.map((s) => (
          <li key={s} className="border border-ink bg-[rgba(127,216,201,0.1)] px-2 py-1 text-[17px] leading-none text-foam">
            {s}
          </li>
        ))}
      </ul>

      <div role="tablist" aria-label={`${project.title} field notes`} onKeyDown={onTabKey} className="mt-5 flex gap-1 border-b border-ink">
        {TABS.map((t, i) => {
          const on = t.id === tab;
          const disabled = !enabled.includes(t);
          return (
            <button
              key={t.id}
              ref={(el) => { tabRefs.current[i] = el; }}
              type="button"
              role="tab"
              id={`${base}-tab-${t.id}`}
              aria-selected={on}
              aria-controls={`${base}-panel`}
              aria-disabled={disabled || undefined}
              tabIndex={on ? 0 : -1}
              title={disabled ? 'No preview for this one yet' : undefined}
              onClick={() => !disabled && setTab(t.id)}
              className={`-mb-px border px-2.5 py-2 font-pixel text-[8px] leading-none sm:text-[9px] ${
                on
                  ? 'border-foam bg-foam text-ink'
                  : disabled
                    ? 'cursor-not-allowed border-stone/40 bg-slate text-stone'
                    : 'border-foam/60 bg-slate text-cream hover:border-foam'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`${base}-panel`}
        aria-labelledby={`${base}-tab-${tab}`}
        tabIndex={0}
        className="min-h-[210px] pt-4"
      >
        {tab === 'overview' && <p className="max-w-[60ch] text-[21px] leading-snug text-[#d5e4de]">{project.overview}</p>}
        {tab === 'preview' && Preview && (
          <Suspense fallback={<p className="text-[19px] text-stone">Loading preview…</p>}>
            <Preview project={project} />
          </Suspense>
        )}
        {tab === 'notes' && (
          <ul className="space-y-2">
            {project.notes.map((n) => (
              <li key={n} className="flex gap-2.5 text-[20px] leading-snug text-[#d5e4de]">
                <span aria-hidden="true" className="mt-[7px] h-1.5 w-1.5 shrink-0 bg-moss-lt" />
                {n}
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2.5 border-t border-ink/70 pt-4">
        <PixelButton href={project.source} size="sm" variant="cream" external>SOURCE</PixelButton>
        <PixelButton href={project.live} size="sm" external>LIVE</PixelButton>
      </div>
    </StonePlaque>
  );
}
