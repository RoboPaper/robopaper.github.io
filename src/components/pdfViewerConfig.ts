import type { Layout, ViewerConfig, ViewerPlugins } from '@embedpdf/viewer-react';
import wasmUrl from '@embedpdf/engine-runtime-wasm32/embedpdf.wasm?url';
import type { Paper } from '../services/model';

export type Progress = Paper['reading_progress'];
export type Stage = ViewerPlugins['stage'];
export type SavedView = ReturnType<Stage['getViewState']>;
export const baseProgress: Progress = { page: 1, zoom: 'page-width', rotation: 0 };
export const engine = { wasmUrl };
export const pdfFeatures: ViewerConfig['features'] = { 'documents.open': false, 'documents.tabs': false, 'documents.download': false, 'documents.print': false, attachments: false, comments: false };
export const readerLayout = (layout: Layout) => layout.remove('menu:document', { from: 'main' })
  .add('panel:outline', { to: 'main', after: 'panel:thumbnails' })
  .panels({ present: { compact: 'sheet', medium: 'overlay', expanded: 'overlay' }, width: {initial:260,min:220,max:320} })
  .panel('thumbnails', {present:'dock',width:{initial:200,min:144,max:260}})
  .panel('outline', {present:'dock',width:{initial:220,min:144,max:280}})
  .remove('zoom', { from: 'main' })
  .place('main', { float: 'bottom-start', hideWhenIdle: false })
  .place('pager', { float: 'bottom-end', hideWhenIdle: false })
  .add({ custom: 'zoom', command: 'menu:zoom', variants: ['inline', 'button'] }, { to: 'pager' })
  .add('zoom:fit-width', { to: 'pager' })
  .add('zoom:fit-page', { to: 'pager' });
export const readerPlugins: ViewerConfig['plugins'] = {
  stage: {
    padding: { top: 22, bottom: 32, left: 28, right: 28 },
    gap: { px: 24 },
    responsive: [{ when: { maxWidth: 640 }, settings: { padding: { left: 16, right: 16 } } }],
  },
};
// EmbedPDF paints page rasters under the stage's page-background frame. Keep
// the filter off that frame so its search, text selection and link layers
// retain their own colors. This selector is covered by the browser tests.
export const pageRasters = 'div[style*="--epdf-page-background"] img[draggable="false"][alt=""]';
export const viewerStyle = { height: '100%', width: '100%', display: 'block' };
export const pdfTokens = {
  background: 'transparent', surface: 'var(--surface-secondary)', 'surface-raised': 'var(--surface)', canvas: 'transparent',
  'page-shadow': 'var(--pdf-page-shadow)',
  text: 'var(--foreground)', 'text-muted': 'var(--muted-foreground)', border: 'var(--border)', hover: 'var(--accent-subtle)',
  radius: 'var(--radius-small)', font: 'inherit',
};
export const validRotation = (degrees?: number) => degrees === 90 || degrees === 180 || degrees === 270 ? degrees : 0;
export const sameView = (a: SavedView | undefined, b: SavedView) => Boolean(a)
  && a!.pageIndex === b.pageIndex
  && a!.anchor.pageIndex === b.anchor.pageIndex
  && Math.abs(a!.anchor.fractionX - b.anchor.fractionX) < 0.002
  && Math.abs(a!.anchor.fractionY - b.anchor.fractionY) < 0.002
  && JSON.stringify(a!.zoom) === JSON.stringify(b.zoom)
  && a!.viewRotation === b.viewRotation;
