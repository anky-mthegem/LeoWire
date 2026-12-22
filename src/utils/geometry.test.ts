import { describe, expect, it } from 'vitest';
import { dragWireSegment, findWireCrossings } from './geometry';
import { Wire } from '../types/schema';

const makeWire = (id: string, points: { x: number; y: number }[]): Wire => ({
  id,
  pageId: 'pg1',
  netName: 'N1',
  wireNumber: '1',
  color: 'BK',
  gauge: '1.5 mm²',
  points,
  startConnection: null,
  endConnection: null,
});

describe('wire crossings & segment dragging', () => {
  it('detects strict H/V crossings and ignores T-junctions at endpoints', () => {
    const wH = makeWire('w1', [
      { x: 100, y: 200 },
      { x: 300, y: 200 },
    ]);
    const wV_cross = makeWire('w2', [
      { x: 200, y: 100 },
      { x: 200, y: 300 },
    ]);
    const wV_tjunc = makeWire('w3', [
      { x: 260, y: 200 },
      { x: 260, y: 300 },
    ]);

    const crossings = findWireCrossings([wH, wV_cross, wV_tjunc]);
    expect(crossings).toHaveLength(1);
    expect(crossings[0]).toEqual({
      x: 200,
      y: 200,
      wireId: 'w1',
      orientation: 'H',
    });
  });

  it('drags a middle horizontal segment without disturbing endpoints', () => {
    const pts = [
      { x: 100, y: 100 },
      { x: 100, y: 200 },
      { x: 300, y: 200 },
      { x: 300, y: 300 },
    ];
    const moved = dragWireSegment(pts, 1, 0, 40, 20);
    expect(moved).toEqual([
      { x: 100, y: 100 },
      { x: 100, y: 240 },
      { x: 300, y: 240 },
      { x: 300, y: 300 },
    ]);
  });

  it('inserts perpendicular jog stubs when dragging an end segment', () => {
    const pts = [
      { x: 100, y: 100 },
      { x: 300, y: 100 },
    ];
    const moved = dragWireSegment(pts, 0, 0, 40, 20);
    expect(moved).toEqual([
      { x: 100, y: 100 },
      { x: 100, y: 140 },
      { x: 300, y: 140 },
      { x: 300, y: 100 },
    ]);
  });
});
