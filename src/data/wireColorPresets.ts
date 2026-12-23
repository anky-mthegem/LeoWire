import {
  WireColorCodeEntry,
  WireColorStandardPreset,
  WireColorStandardPresetId,
} from '../types/schema';

export interface WireColorPaletteOption {
  colorName: string;
  code: string;
  hex: string;
  stripeHex?: string;
}

export const WIRE_COLOR_PALETTE: WireColorPaletteOption[] = [
  { colorName: 'Red', code: 'RD', hex: '#DC2626' },
  { colorName: 'Bright Red', code: 'RD', hex: '#EF4444' },
  { colorName: 'Yellow', code: 'YE', hex: '#EAB308' },
  { colorName: 'Blue', code: 'BU', hex: '#2563EB' },
  { colorName: 'Dark Blue', code: 'BU', hex: '#1D4ED8' },
  { colorName: 'Light Blue', code: 'LBU', hex: '#38BDF8' },
  { colorName: 'Black', code: 'BK', hex: '#18181B' },
  { colorName: 'Green-Yellow', code: 'GNYE', hex: '#16A34A', stripeHex: '#FACC15' },
  { colorName: 'Blue-White', code: 'BUWH', hex: '#1D4ED8', stripeHex: '#FFFFFF' },
  { colorName: 'Brown', code: 'BN', hex: '#92400E' },
  { colorName: 'White', code: 'WH', hex: '#F8FAFC' },
  { colorName: 'Orange', code: 'OG', hex: '#F97316' },
  { colorName: 'Grey', code: 'GY', hex: '#64748B' },
  { colorName: 'Violet', code: 'VT', hex: '#8B5CF6' },
  { colorName: 'Pink', code: 'PK', hex: '#EC4899' },
  { colorName: 'Green', code: 'GN', hex: '#16A34A' },
];

export const WIRE_COLOR_PRESET_LABELS: Record<WireColorStandardPresetId, string> = {
  INDIA_RYB: 'India Standard (R-Y-B)',
  BIS_IS11353_IEC: 'Modern BIS / IEC 60445 + 60204-1',
  IEC_60204_1: 'IEC 60204-1 Industrial Machinery',
  CUSTOM: 'Custom',
};

const INDIA_RYB_ENTRIES: Omit<WireColorCodeEntry, 'id'>[] = [
  {
    netPattern: 'L1',
    colorName: 'Red',
    hex: '#DC2626',
    represents: 'Phase 1 (R / L1) – 3-Phase AC Power',
  },
  {
    netPattern: 'L2',
    colorName: 'Yellow',
    hex: '#EAB308',
    represents: 'Phase 2 (Y / L2) – 3-Phase AC Power',
  },
  {
    netPattern: 'L3',
    colorName: 'Blue',
    hex: '#2563EB',
    represents: 'Phase 3 (B / L3) – 3-Phase AC Power',
  },
  {
    netPattern: 'N',
    colorName: 'Black',
    hex: '#18181B',
    represents: 'Neutral (N) – AC Return',
  },
  {
    netPattern: 'PE',
    colorName: 'Green-Yellow',
    hex: '#16A34A',
    stripeHex: '#FACC15',
    represents: 'Protective Earth (PE) – Safety Ground Only',
  },
  {
    netPattern: '24VDC',
    colorName: 'Brown',
    hex: '#92400E',
    represents: '+24V DC Supply & PLC Output (DQ)',
  },
  {
    netPattern: '0V',
    colorName: 'Dark Blue',
    hex: '#1D4ED8',
    represents: '0V DC Common / Negative',
  },
  {
    netPattern: 'DI',
    colorName: 'White',
    hex: '#F8FAFC',
    represents: 'PLC Digital Input (DI)',
  },
  {
    netPattern: 'AC_CTRL',
    colorName: 'Bright Red',
    hex: '#EF4444',
    represents: 'AC Control Circuit (230V / 110V AC)',
  },
  {
    netPattern: 'EXT',
    colorName: 'Orange',
    hex: '#F97316',
    represents: 'External / Interlock (Live with Isolator OFF)',
  },
];

const BIS_IS11353_IEC_ENTRIES: Omit<WireColorCodeEntry, 'id'>[] = [
  {
    netPattern: 'L1',
    colorName: 'Brown',
    hex: '#92400E',
    represents: 'Phase 1 (L1) – 3-Phase AC Power',
  },
  {
    netPattern: 'L2',
    colorName: 'Black',
    hex: '#18181B',
    represents: 'Phase 2 (L2) – 3-Phase AC Power',
  },
  {
    netPattern: 'L3',
    colorName: 'Grey',
    hex: '#64748B',
    represents: 'Phase 3 (L3) – 3-Phase AC Power',
  },
  {
    netPattern: 'N',
    colorName: 'Light Blue',
    hex: '#38BDF8',
    represents: 'Neutral (N) – AC Return',
  },
  {
    netPattern: 'PE',
    colorName: 'Green-Yellow',
    hex: '#16A34A',
    stripeHex: '#FACC15',
    represents: 'Protective Earth (PE) – Safety Ground Only',
  },
  {
    netPattern: 'AC_CTRL',
    colorName: 'Red',
    hex: '#DC2626',
    represents: 'AC Control Circuit',
  },
  {
    netPattern: '24VDC',
    colorName: 'Dark Blue',
    hex: '#1D4ED8',
    represents: '+24V DC Control Supply',
  },
  {
    netPattern: '0V',
    colorName: 'Blue-White',
    hex: '#1D4ED8',
    stripeHex: '#FFFFFF',
    represents: '0V DC Common / Return',
  },
  {
    netPattern: 'EXT',
    colorName: 'Orange',
    hex: '#F97316',
    represents: 'External / Interlock (Live with Isolator OFF)',
  },
];

const IEC_60204_1_ENTRIES: Omit<WireColorCodeEntry, 'id'>[] = [
  {
    netPattern: 'L1',
    colorName: 'Black',
    hex: '#18181B',
    represents: 'AC & DC Power Circuits (L1 / L2 / L3)',
  },
  {
    netPattern: 'N',
    colorName: 'Light Blue',
    hex: '#38BDF8',
    represents: 'Neutral (N) – Grounded AC Conductor',
  },
  {
    netPattern: 'PE',
    colorName: 'Green-Yellow',
    hex: '#16A34A',
    stripeHex: '#FACC15',
    represents: 'Protective Earth (PE) – Safety Ground',
  },
  {
    netPattern: 'AC_CTRL',
    colorName: 'Red',
    hex: '#DC2626',
    represents: 'AC Control Circuits',
  },
  {
    netPattern: '24VDC',
    colorName: 'Dark Blue',
    hex: '#1D4ED8',
    represents: 'DC Control Circuits (+24V DC)',
  },
  {
    netPattern: '0V',
    colorName: 'Blue-White',
    hex: '#1D4ED8',
    stripeHex: '#FFFFFF',
    represents: 'DC Common / Return (0V)',
  },
  {
    netPattern: 'EXT',
    colorName: 'Orange',
    hex: '#F97316',
    represents: 'Interlock / External Voltage (Live when Main OFF)',
  },
];

export function createWireColorScheme(
  preset: WireColorStandardPresetId = 'INDIA_RYB'
): WireColorStandardPreset {
  const source =
    preset === 'BIS_IS11353_IEC'
      ? BIS_IS11353_IEC_ENTRIES
      : preset === 'IEC_60204_1'
      ? IEC_60204_1_ENTRIES
      : INDIA_RYB_ENTRIES;

  return {
    preset: preset === 'CUSTOM' ? 'INDIA_RYB' : preset,
    entries: source.map((entry, idx) => ({
      ...entry,
      id: `wc-${preset.toLowerCase()}-${idx + 1}`,
    })),
  };
}
