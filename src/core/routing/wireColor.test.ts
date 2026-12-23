import { beforeEach, describe, expect, it } from 'vitest';
import { migrateProject } from '../../types/schema';
import { createWireColorScheme } from '../../data/wireColorPresets';
import {
  getAutoWireColorForNet,
  matchWireColorEntry,
  resolveCanvasWireAppearance,
  resolveWireAppearance,
} from './wireColor';
import { useProjectStore } from '../../store/useProjectStore';

describe('wireColor matching & appearance', () => {
  it('matches Indian RYB standard nets including striped PE', () => {
    const scheme = createWireColorScheme('INDIA_RYB');

    expect(matchWireColorEntry('L1', scheme)?.colorName).toBe('Red');
    expect(matchWireColorEntry('L2', scheme)?.colorName).toBe('Yellow');
    expect(matchWireColorEntry('L3', scheme)?.colorName).toBe('Blue');
    expect(matchWireColorEntry('N', scheme)?.colorName).toBe('Black');

    const pe = matchWireColorEntry('PE', scheme);
    expect(pe?.colorName).toBe('Green-Yellow');
    expect(pe?.hex).toBe('#16A34A');
    expect(pe?.stripeHex).toBe('#FACC15');

    expect(matchWireColorEntry('+24VDC', scheme)?.colorName).toBe('Brown');
    expect(matchWireColorEntry('I0.0', scheme)?.colorName).toBe('White');
  });

  it('matches BIS / IEC 60445 + 60204-1 including striped 0V Blue-White', () => {
    const scheme = createWireColorScheme('BIS_IS11353_IEC');

    expect(matchWireColorEntry('L1', scheme)?.colorName).toBe('Brown');
    expect(matchWireColorEntry('L2', scheme)?.colorName).toBe('Black');
    expect(matchWireColorEntry('L3', scheme)?.colorName).toBe('Grey');
    expect(matchWireColorEntry('N', scheme)?.colorName).toBe('Light Blue');

    const zeroV = getAutoWireColorForNet('0V', scheme);
    expect(zeroV).toEqual({ color: 'Blue-White', stripeHex: '#FFFFFF' });

    const appearance = resolveWireAppearance(
      { color: 'Blue-White', netName: '0V' },
      scheme
    );
    expect(appearance).toEqual({ hex: '#1D4ED8', stripeHex: '#FFFFFF' });
  });

  it('adds high-contrast casing for Black wires in dark mode and White wires in light mode', () => {
    const scheme = createWireColorScheme('INDIA_RYB');

    const darkBlack = resolveCanvasWireAppearance({ color: 'Black', netName: 'N' }, scheme, 'dark');
    expect(darkBlack.casingHex).toBeTruthy();

    const lightWhite = resolveCanvasWireAppearance({ color: 'White', netName: 'DI' }, scheme, 'light');
    expect(lightWhite.casingHex).toBeTruthy();
  });
});

describe('migrateProject wireColorScheme backwards compatibility', () => {
  it('defaults older .leowire files without wireColorScheme to INDIA_RYB', () => {
    const legacyJson = {
      id: 'legacy-1',
      name: 'Legacy Panel',
      standard: 'IEC',
      pages: [
        {
          id: 'p1',
          higherLevelFunction: '=A1',
          mountingLocation: '+CAB1',
          pageNumber: 1,
          title: 'Main',
          sheetSize: 'A3',
          orientation: 'landscape',
          gridSpacing: 20,
          type: 'MultiLine',
          symbols: [],
          wires: [],
          interruptionPoints: [],
          annotations: [],
        },
      ],
      partsDatabase: [],
      globalTags: [],
    };

    const migrated = migrateProject(legacyJson);
    expect(migrated.wireColorScheme?.preset).toBe('INDIA_RYB');
    expect(migrated.wireColorScheme?.entries.length).toBeGreaterThanOrEqual(10);
  });
});

describe('useProjectStore wire color scheme actions', () => {
  beforeEach(() => {
    useProjectStore.getState().openSampleProject();
  });

  it('switches presets, transitions to CUSTOM on manual edit, and supports undo/redo', () => {
    const store = useProjectStore.getState();
    expect(store.project?.wireColorScheme?.preset).toBe('INDIA_RYB');

    store.setWireColorPreset('BIS_IS11353_IEC');
    expect(useProjectStore.getState().project?.wireColorScheme?.preset).toBe('BIS_IS11353_IEC');

    const firstId = useProjectStore.getState().project!.wireColorScheme!.entries[0].id;
    useProjectStore.getState().updateWireColorEntry(firstId, {
      represents: 'Custom Feeder L1',
    });

    const afterEdit = useProjectStore.getState().project!.wireColorScheme!;
    expect(afterEdit.preset).toBe('CUSTOM');
    expect(afterEdit.entries[0].represents).toBe('Custom Feeder L1');

    useProjectStore.getState().addWireColorEntry({
      netPattern: 'SAFETY',
      colorName: 'Pink',
      hex: '#EC4899',
      represents: 'Safety Relay Channel',
    });
    expect(
      useProjectStore.getState().project!.wireColorScheme!.entries.some(
        (e) => e.netPattern === 'SAFETY'
      )
    ).toBe(true);

    // Undo restores prior state
    useProjectStore.temporal.getState().undo();
    expect(
      useProjectStore.getState().project!.wireColorScheme!.entries.some(
        (e) => e.netPattern === 'SAFETY'
      )
    ).toBe(false);
  });

  it('auto-colors new wires by netName and re-colors existing wires on apply', () => {
    useProjectStore.getState().setWireColorPreset('INDIA_RYB');
    useProjectStore.getState().addWire(
      [
        { x: 100, y: 100 },
        { x: 200, y: 100 },
      ],
      'PE'
    );

    const page = useProjectStore.getState().project!.pages[0];
    const added = page.wires[page.wires.length - 1];
    expect(added.color).toBe('Green-Yellow');
    expect(added.stripeHex).toBe('#FACC15');

    useProjectStore.getState().setWireColorPreset('BIS_IS11353_IEC');
    useProjectStore.getState().applyWireColorSchemeToAllWires();

    const updatedL1 = useProjectStore
      .getState()
      .project!.pages[0].wires.find((w) => w.netName === 'L1');
    expect(updatedL1?.color).toBe('Brown');
  });
});
