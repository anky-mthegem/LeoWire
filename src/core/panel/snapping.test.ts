import { describe, expect, it } from 'vitest';
import {
  packComponentsOnRail,
  snapToDinRail,
  snapToGridMm,
  validatePanelPlacement,
} from './snapping';
import { PanelDefinition, PanelRail, PlacedPanelComponent } from '../../types/schema';

const rail: PanelRail = {
  id: 'rail-1',
  railType: 'TS35x7.5',
  xMm: 50,
  yMm: 200,
  lengthMm: 400,
  orientation: 'horizontal',
};

describe('panel snapping & validation', () => {
  it('snaps values to gridMm', () => {
    expect(snapToGridMm(124, 10)).toBe(120);
    expect(snapToGridMm(126, 10)).toBe(130);
  });

  it('snaps component to nearby horizontal DIN rail and clamps X within rail bounds', () => {
    const res = snapToDinRail(30, 152, 45, 80, [rail], 20);
    expect(res.snappedRailId).toBe('rail-1');
    expect(res.xMm).toBe(50);
    expect(res.yMm).toBe(160); // centered at y=200 => 200 - 80/2 = 160
  });

  it('packs multiple components sequentially along a DIN rail with clearance', () => {
    const packed = packComponentsOnRail(
      [
        { deviceTag: '-Q1', partNumber: 'P1', widthMm: 54, heightMm: 90 },
        { deviceTag: '-K1', partNumber: 'P2', widthMm: 45, heightMm: 85, clearanceMm: { top: 0, bottom: 0, left: 5, right: 5 } },
      ],
      rail,
      60
    );
    expect(packed).toHaveLength(2);
    expect(packed[0].xMm).toBe(60);
    expect(packed[0].yMm).toBe(155);
    expect(packed[1].xMm).toBe(60 + 54 + 5 + 5);
    expect(packed[1].snappedRailId).toBe('rail-1');
  });

  it('detects outOfBounds, overlapsComponent, and hitsLockedArea', () => {
    const existing: PlacedPanelComponent = {
      id: 'c1',
      deviceTag: '-Q1',
      partNumber: 'P1',
      xMm: 100,
      yMm: 100,
      widthMm: 50,
      heightMm: 80,
      rotation: 0,
    };
    const panel: PanelDefinition = {
      id: 'pan1',
      name: 'Main',
      mountingLocation: '+CAB1',
      panelType: 'Backplate',
      widthMm: 400,
      heightMm: 400,
      scale: 5,
      gridMm: 10,
      rails: [rail],
      ducts: [],
      lockedAreas: [{ id: 'l1', label: 'Door Lock', xMm: 300, yMm: 100, widthMm: 60, heightMm: 60 }],
      placedComponents: [existing],
      dimensions: [],
    };

    const bad: PlacedPanelComponent = {
      id: 'c2',
      deviceTag: '-K1',
      partNumber: 'P2',
      xMm: 120,
      yMm: 120,
      widthMm: 300,
      heightMm: 80,
      rotation: 0,
    };

    const v = validatePanelPlacement(bad, panel, []);
    expect(v.outOfBounds).toBe(true);
    expect(v.overlapsComponent).toBe(true);
    expect(v.hitsLockedArea).toBe(true);
    expect(v.warnings.length).toBeGreaterThanOrEqual(3);
  });
});
