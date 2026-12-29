/** Shared pixel UI: container, buttons, stone plaques with moss accents. */
import type { HTMLAttributes, ReactNode } from 'react';

/**
 * One centred column shared by every section so the vertical edges line up.
 * `dock` marks the column the pond measures to fit its project markers in the margins.
 */
export function Container({ children, className = '', dock = false }: { children: ReactNode; className?: string; dock?: boolean }) {
  return (
    <div data-pond-dock={dock || undefined} className={`mx-auto w-full max-w-5xl px-4 sm:px-6 ${className}`}>
      {children}
    </div>
  );
}

const BTN_VARIANTS = {
  koi: 'bg-koi text-ink',
  cream: 'bg-cream text-ink',
  foam: 'bg-foam text-ink',
} as const;

interface PixelButtonProps {
  href?: string;
  /** renders a <button> instead of a link (when there is no href) */
  onClick?: () => void;
  /** with href: download instead of navigating (string = suggested filename) */
  download?: string | boolean;
  variant?: keyof typeof BTN_VARIANTS;
  size?: 'md' | 'sm';
  external?: boolean;
  children: ReactNode;
}

export function PixelButton({ href, onClick, download, variant = 'koi', size = 'md', external, children }: PixelButtonProps) {
  const base =
    'inline-flex items-center font-pixel leading-none tracking-wide border border-ink shadow-[3px_3px_0_#0b1f1a] select-none';
  const sizing = size === 'sm' ? 'text-[9px] px-3 py-2.5' : 'text-[10px] px-4 py-3.5';
  const live = `${base} ${sizing} ${BTN_VARIANTS[variant]} transition-[transform,box-shadow] duration-100 ease-[steps(2)] hover:-translate-x-px hover:-translate-y-px hover:shadow-[4px_4px_0_#0b1f1a] active:translate-x-[2px] active:translate-y-[2px] active:shadow-[1px_1px_0_#0b1f1a]`;
  if (!href && onClick) {
    return (
      <button type="button" onClick={onClick} className={live}>
        {children}
      </button>
    );
  }
  if (!href) {
    return (
      <span aria-disabled="true" title="Not available yet" className={`${base} ${sizing} ${BTN_VARIANTS[variant]} cursor-not-allowed opacity-40`}>
        {children}
      </span>
    );
  }
  return (
    <a
      href={href}
      download={download === true ? '' : download || undefined}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      className={live}
    >
      {children}
    </a>
  );
}

/* ---------- moss: tiny pixel tufts rendered as crisp SVG rects ---------- */

const MOSS = ['#3f7a35', '#5f9e44', '#8cc95a'];

function hash(n: number) {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
}

/** A strip of moss `cols` pixels wide that grows up from its bottom edge (or down, if `hang`). */
function Moss({ cols, seed, hang = false, className = '' }: { cols: number; seed: number; hang?: boolean; className?: string }) {
  const rects: ReactNode[] = [];
  for (let x = 0; x < cols; x++) {
    const taper = Math.min(x + 1, cols - x) / (cols / 2);
    const h = Math.max(1, Math.round((1 + hash(seed + x) * 2.4) * Math.min(1, taper + 0.3)));
    for (let y = 0; y < h; y++) {
      const c = y === h - 1 ? (hash(seed * 3 + x) > 0.5 ? MOSS[2] : MOSS[1]) : MOSS[y === 0 ? 0 : 1];
      rects.push(<rect key={`${x}-${y}`} x={x} y={hang ? y : 4 - 1 - y} width={1} height={1} fill={c} />);
    }
  }
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${cols} 4`}
      width={cols * 3}
      height={12}
      shapeRendering="crispEdges"
      className={`pointer-events-none absolute ${className}`}
    >
      {rects}
    </svg>
  );
}

interface StonePlaqueProps extends HTMLAttributes<HTMLElement> {
  children: ReactNode;
  className?: string;
  seed?: number;
  lift?: boolean;
  /** `strong`: near-opaque centre fading slightly toward the edges, for the hero */
  tone?: 'default' | 'strong';
  as?: 'div' | 'article' | 'h2';
}

/**
 * Mossy slate plaque: 1px crisp border, dark translucent fill so the water
 * reads through, faint stone inner rim, moss tufts on its edges.
 */
const FILL = {
  default: 'bg-[rgba(13,33,29,0.76)]',
  strong: 'bg-[radial-gradient(ellipse_at_35%_50%,rgba(7,22,19,0.95)_40%,rgba(9,27,23,0.84)_100%)]',
};

export function StonePlaque({ children, className = '', seed = 1, lift = false, tone = 'default', as: Tag = 'div', ...rest }: StonePlaqueProps) {
  return (
    <Tag
      {...rest}
      className={`relative border border-ink ${FILL[tone]} shadow-[inset_0_0_0_1px_rgba(154,163,160,0.14),inset_0_-3px_0_rgba(63,122,53,0.28),3px_3px_0_#0b1f1a] ${
        lift ? 'transition-[transform,box-shadow] duration-150 ease-[steps(2)] hover:-translate-y-0.5 hover:shadow-[inset_0_0_0_1px_rgba(154,163,160,0.2),inset_0_-3px_0_rgba(63,122,53,0.34),3px_5px_0_#0b1f1a]' : ''
      } ${className}`}
    >
      <Moss cols={9 + Math.round(hash(seed) * 6)} seed={seed} className="-top-[11px] left-3" />
      <Moss cols={5 + Math.round(hash(seed + 9) * 4)} seed={seed + 40} className="-top-[11px] right-5" />
      <Moss cols={6} seed={seed + 80} hang className="-bottom-[10px] left-[38%]" />
      {children}
    </Tag>
  );
}

/** "01 PROJECTS"-style section header plaque. */
export function SectionTitle({ index, children, seed }: { index: string; children: ReactNode; seed: number }) {
  return (
    <StonePlaque as="h2" seed={seed} className="mb-7 inline-flex items-center gap-3 px-4 py-3 font-pixel text-[15px] font-normal sm:text-lg">
      <span className="border border-ink bg-moss px-1.5 py-1 text-[9px] text-ink">{index}</span>
      <span className="[text-shadow:2px_2px_0_#0b1f1a]">{children}</span>
    </StonePlaque>
  );
}
