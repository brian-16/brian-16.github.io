import { useEffect, useState } from 'react';

/* 16×16 head-and-shoulders silhouette shown when the photo is missing */
const SILHOUETTE = [
  '................',
  '................',
  '......####......',
  '.....######.....',
  '....########....',
  '....########....',
  '....########....',
  '.....######.....',
  '......####......',
  '.......##.......',
  '....########....',
  '..############..',
  '.##############.',
  '.##############.',
  '################',
  '################',
];

function PixelPlaceholder() {
  return (
    <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className="h-full w-full" role="img" aria-label="Photo placeholder">
      <rect width="16" height="16" fill="#143630" />
      {SILHOUETTE.flatMap((row, y) =>
        [...row].map((ch, x) =>
          ch === '#' ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={(x + y) % 5 === 0 ? '#2f625a' : '#285650'} /> : null,
        ),
      )}
    </svg>
  );
}

interface PortraitProps {
  src?: string;
  alt: string;
  caption?: string | false;
}

/** Square pixel-framed portrait with an optional caption bar directly beneath. */
export default function Portrait({ src, alt, caption = 'PHOTO / ABOUT' }: PortraitProps) {
  const [failed, setFailed] = useState(!src);
  useEffect(() => setFailed(!src), [src]);

  return (
    <figure className="w-36 shrink-0 shadow-[3px_3px_0_#0b1f1a] sm:w-44">
      <div className="aspect-square overflow-hidden border border-ink bg-[#143630]">
        {failed ? (
          <PixelPlaceholder />
        ) : (
          <img src={src} alt={alt} className="h-full w-full object-cover" onError={() => setFailed(true)} />
        )}
      </div>
      {caption && (
        <figcaption className="border border-t-0 border-ink bg-ink/90 px-2 py-1.5 font-pixel text-[8px] leading-none tracking-wider text-foam">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
