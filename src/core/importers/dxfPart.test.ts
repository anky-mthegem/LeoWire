import { describe, expect, it } from 'vitest';
import { parseDxfToPrimitives } from './dxfPart';
import { GRID_SIZE } from '../../data/symbolLibrary';

const SAMPLE_DXF = `0
SECTION
2
HEADER
0
ENDSEC
0
SECTION
2
ENTITIES
0
LINE
8
0
10
10.0
20
10.0
11
30.0
21
10.0
0
LWPOLYLINE
8
0
70
1
10
10.0
20
10.0
10
30.0
20
10.0
10
30.0
20
26.0
10
10.0
20
26.0
0
CIRCLE
8
0
10
20.0
20
18.0
40
4.0
0
ARC
8
0
10
20.0
20
18.0
40
6.0
50
0.0
51
90.0
0
TEXT
8
0
10
15.0
20
14.0
40
2.5
1
K1
72
1
0
ENDSEC
0
EOF`;

describe('parseDxfToPrimitives', () => {
  it('extracts LINE, LWPOLYLINE, CIRCLE, ARC, and TEXT normalized to (0,0) and scaled to grid units', () => {
    const result = parseDxfToPrimitives(SAMPLE_DXF);

    expect(result.primitives).toHaveLength(5);
    expect(result.width % GRID_SIZE).toBe(0);
    expect(result.height % GRID_SIZE).toBe(0);
    expect(result.width).toBeGreaterThan(0);
    expect(result.height).toBeGreaterThan(0);

    const [line, poly, circle, arc, text] = result.primitives;

    expect(line.type).toBe('line');
    if (line.type === 'line') {
      // Bottom edge of [10..30] x [10..26] -> minX=10, maxY=26 => x: 0..100, y: 80
      expect(line.x1).toBe(0);
      expect(line.x2).toBe(100);
      expect(line.y1).toBe(80);
      expect(line.y2).toBe(80);
    }

    expect(poly.type).toBe('polyline');
    if (poly.type === 'polyline') {
      expect(poly.closed).toBe(true);
      expect(poly.points).toEqual([0, 80, 100, 80, 100, 0, 0, 0]);
    }

    expect(circle.type).toBe('circle');
    if (circle.type === 'circle') {
      expect(circle.x).toBe(50);
      expect(circle.y).toBe(40);
      expect(circle.radius).toBe(20);
    }

    expect(arc.type).toBe('arc');
    if (arc.type === 'arc') {
      expect(arc.x).toBe(50);
      expect(arc.y).toBe(40);
      expect(arc.innerRadius).toBe(30);
      expect(arc.outerRadius).toBe(30);
      expect(arc.angle).toBe(90);
      expect(arc.rotation).toBe(270);
    }

    expect(text.type).toBe('text');
    if (text.type === 'text') {
      expect(text.text).toBe('K1');
      expect(text.align).toBe('center');
    }
  });

  it('supports legacy POLYLINE + VERTEX + SEQEND sequences', () => {
    const legacyDxf = `0
SECTION
2
ENTITIES
0
POLYLINE
70
1
0
VERTEX
10
0
20
0
0
VERTEX
10
20
20
0
0
VERTEX
10
20
20
20
0
SEQEND
0
ENDSEC
0
EOF`;
    const result = parseDxfToPrimitives(legacyDxf);
    expect(result.primitives).toHaveLength(1);
    expect(result.primitives[0]).toMatchObject({
      type: 'polyline',
      closed: true,
      points: [0, 100, 100, 100, 100, 0],
    });
  });

  it('returns empty result for empty or entity-less DXF', () => {
    expect(parseDxfToPrimitives('')).toEqual({ primitives: [], width: 0, height: 0 });
    expect(parseDxfToPrimitives('0\nSECTION\n2\nENTITIES\n0\nENDSEC\n0\nEOF')).toEqual({
      primitives: [],
      width: 0,
      height: 0,
    });
  });
});
