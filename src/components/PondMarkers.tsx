import { useEffect, useState } from 'react';
import { projects } from '../data/projects';
import { pondLink, usePondLink } from '../pond/link';

/**
 * Pointer hit areas over the stepping stones the pond draws in the page
 * margins. The stones themselves are canvas pixels; these just catch hover
 * and clicks. Keyboard and screen-reader users get the same actions from the
 * project rows, so the hit areas stay out of the accessibility tree.
 *
 * A small hint sits under the stones until the first project is opened.
 */
export default function PondMarkers() {
  const { markers, selected } = usePondLink();
  const [hintDone, setHintDone] = useState(false);
  useEffect(() => { if (selected) setHintDone(true); }, [selected]);

  const last = markers[markers.length - 1];
  return (
    <>
      {markers.map((m) => (
        <div
          key={m.id}
          aria-hidden="true"
          title={projects.find((p) => p.id === m.id)?.title}
          onPointerEnter={() => pondLink.hover(m.id)}
          onPointerLeave={() => pondLink.unhover(m.id)}
          onClick={() => pondLink.select(m.id)}
          className="fixed z-[3] cursor-pointer"
          style={{ left: m.x - m.w / 2, top: m.y - m.h / 2, width: m.w, height: m.h }}
        />
      ))}
      {last && !hintDone && (
        <p
          aria-hidden="true"
          className="pointer-events-none fixed z-[3] w-[120px] text-center text-[17px] leading-[1.05] text-lotus/90 [text-shadow:1px_1px_0_#0b1f1a,2px_2px_0_rgba(11,31,26,0.6)]"
          style={{ left: Math.max(6, last.x - 60), top: last.y + last.h / 2 + 2 }}
        >
          click a stone to open projects
        </p>
      )}
    </>
  );
}
