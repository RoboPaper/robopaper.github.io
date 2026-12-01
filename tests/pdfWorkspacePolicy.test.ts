import { describe, expect, it } from 'vitest';
import { documentIdFor, evictionVictim, isRestorableView, MAX_OPEN_DOCUMENTS } from '../src/components/pdfWorkspacePolicy';

describe('PDF workspace policy', () => {
  it('uses stable, bounded and collision-resistant document ids', () => {
    const key = 'RoboPaper/paper-library/main/demo-1/' + 'a'.repeat(64);
    expect(documentIdFor(key)).toBe(documentIdFor(key));
    expect(documentIdFor(key)).not.toBe(documentIdFor(key.replace('demo-1', 'demo-2')));
    expect(documentIdFor(key)).not.toBe(documentIdFor(key.replace('main', 'dev')));
    expect(documentIdFor(key)).toMatch(/^rp-[a-z0-9]+-\d+$/);
    expect(documentIdFor(key)).not.toContain('/');
    expect(new Set(Array.from({ length: 2_000 }, (_, index) => documentIdFor(`paper-${index}/` + 'b'.repeat(64)))).size).toBe(2_000);
  });

  it('evicts the least-recently-used document and never the active one', () => {
    expect(MAX_OPEN_DOCUMENTS).toBe(4);
    expect(evictionVictim(['a', 'b', 'c', 'd'], 'd')).toBe('a');
    expect(evictionVictim(['a', 'b', 'c', 'd'], 'b')).toBe('a');
    expect(evictionVictim(['a'], 'a')).toBeUndefined();
    expect(evictionVictim([], 'a')).toBeUndefined();
  });

  it('only restores structurally valid persisted views', () => {
    const view = { pageIndex: 2, anchor: { fractionX: 0.25, fractionY: 0.75 }, zoom: { level: 1.5 }, viewRotation: 0 };
    expect(isRestorableView(view)).toBe(true);
    expect(isRestorableView(null)).toBe(false);
    expect(isRestorableView({ ...view, pageIndex: -1 })).toBe(false);
    expect(isRestorableView({ ...view, pageIndex: 1.5 })).toBe(false);
    expect(isRestorableView({ ...view, anchor: { fractionX: Number.NaN, fractionY: 0 } })).toBe(false);
    expect(isRestorableView({ ...view, zoom: 'page-width' })).toBe(false);
  });
});
