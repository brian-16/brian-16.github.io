import { useState } from 'react';
import type { Project } from '../../data/projects';
import { PixelButton } from '../ui';

const asset = (src: string) => (/^(https?:)?\/\//.test(src) ? src : `${import.meta.env.BASE_URL}${src.replace(/^\//, '')}`);

/**
 * Screenshot gallery: one large image + a thumbnail strip. As a fallback (with a
 * `note`) it adds a GitHub link, since the panel's own Source button may be out of view.
 * Used on its own and as the fallback when an interactive preview can't run.
 */
export default function Gallery({ project, note }: { project: Project; note?: string }) {
  const shots = project.gallery ?? [];
  const [i, setI] = useState(0);
  const shot = shots[i];

  return (
    <div>
      {note && <p className="mb-3 text-[18px] text-stone">{note}</p>}
      {shot ? (
        <>
          <figure>
            <a href={asset(shot.src)} target="_blank" rel="noopener noreferrer" className="block border border-ink bg-ink">
              <img
                src={asset(shot.src)}
                alt={shot.caption}
                width={960}
                height={540}
                className="block aspect-video h-auto w-full object-contain [image-rendering:pixelated]"
              />
            </a>
            <figcaption className="mt-1.5 text-[18px] text-lotus">{shot.caption}</figcaption>
          </figure>
          {shots.length > 1 && (
            <ul aria-label="Screenshots" className="mt-2 flex gap-1.5 overflow-x-auto pb-1">
              {shots.map((s, k) => (
                <li key={s.src} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => setI(k)}
                    aria-label={s.caption}
                    aria-current={k === i || undefined}
                    className={`block border ${k === i ? 'border-koi' : 'border-ink opacity-70 hover:opacity-100'}`}
                  >
                    <img src={asset(s.src)} alt="" loading="lazy" width={72} height={40} className="block h-10 w-[72px] object-cover [image-rendering:pixelated]" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p className="text-[19px] text-stone">No screenshots yet.</p>
      )}
      {note && project.source && (
        <div className="mt-3">
          <PixelButton href={project.source} size="sm" variant="cream" external>VIEW ON GITHUB</PixelButton>
        </div>
      )}
    </div>
  );
}
