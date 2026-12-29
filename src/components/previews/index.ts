/**
 * Preview registry: `preview: 'name'` in src/data/projects.ts picks one of these.
 * Each preview is lazy-loaded, so its code only downloads when someone opens
 * that project's Preview tab and the koi pond's first load stays small.
 */
import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { PreviewKind, Project } from '../../data/projects';

export type PreviewProps = { project: Project };

export const PREVIEWS: Record<PreviewKind, LazyExoticComponent<ComponentType<PreviewProps>>> = {
  expectimax: lazy(() => import('./ExpectimaxPreview')),
  'koi-steering': lazy(() => import('./KoiSteeringPreview')),
  apothecary: lazy(() => import('./apothecary/ApothecaryPreview')),
};
