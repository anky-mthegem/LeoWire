import {
  Wire,
  WireColorCodeEntry,
  WireColorStandardPreset,
} from '../../types/schema';
import {
  createWireColorScheme,
  WIRE_COLOR_PALETTE,
} from '../../data/wireColorPresets';

const NET_ALIAS_MAP: Record<string, string[]> = {
  L1: ['L1', 'R', 'U', 'U1', 'U2'],
  L2: ['L2', 'Y', 'V', 'V1', 'V2'],
  L3: ['L3', 'B', 'W', 'W1', 'W2'],
  N: ['N', 'NEUTRAL'],
  PE: ['PE', 'GND', 'EARTH', 'PGND'],
  '24VDC': ['24VDC', '+24VDC', '+24V', '24V', 'L+', 'DQ'],
  '0V': ['0V', '0VDC', '-24V', 'M', 'COM'],
  DI: ['DI', 'I0', 'I1'],
  AC_CTRL: ['AC_CTRL', '230VAC', '110VAC', 'CTRL'],
  EXT: ['EXT', 'INTERLOCK'],
};

function expandPatternTokens(pattern: string): string[] {
  return pattern
    .toUpperCase()
    .split(/[,/|]+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

/**
 * Matches a schematic net name against the active project's wire color scheme.
 */
export function matchWireColorEntry(
  netName: string,
  scheme?: WireColorStandardPreset
): WireColorCodeEntry | undefined {
  const cleanNet = netName.trim().toUpperCase();
  if (!cleanNet) return undefined;

  const activeScheme = scheme || createWireColorScheme('INDIA_RYB');
  const entries = activeScheme.entries || [];

  // 1. Exact token match against entry netPattern
  for (const entry of entries) {
    const tokens = expandPatternTokens(entry.netPattern);
    if (tokens.includes(cleanNet)) {
      return entry;
    }
  }

  // 2. Prefix / PLC address match (e.g. L1_1 -> L1, I0.0 -> DI, Q0.0 -> DQ/24VDC)
  for (const entry of entries) {
    const tokens = expandPatternTokens(entry.netPattern);
    for (const token of tokens) {
      if (cleanNet.startsWith(`${token}_`) || cleanNet.startsWith(`${token}-`)) {
        return entry;
      }
      if (token === 'DI' && /^I\d+(\.\d+)?$/.test(cleanNet)) {
        return entry;
      }
      if ((token === 'DQ' || token === '24VDC') && /^Q\d+(\.\d+)?$/.test(cleanNet)) {
        return entry;
      }
    }
  }

  // 3. Alias match (e.g., +24VDC -> 24VDC, R -> L1, EARTH -> PE)
  for (const [canonical, aliases] of Object.entries(NET_ALIAS_MAP)) {
    const isAliasMatch =
      aliases.includes(cleanNet) ||
      aliases.some((a) => cleanNet.startsWith(`${a}_`) || cleanNet.startsWith(`${a}-`));
    if (!isAliasMatch) continue;

    const matched = entries.find((e) => {
      const tokens = expandPatternTokens(e.netPattern);
      return tokens.includes(canonical) || tokens.some((t) => aliases.includes(t));
    });
    if (matched) return matched;
  }

  return undefined;
}

/**
 * Resolves the display hex (and optional stripeHex) for any wire.
 */
export function resolveWireAppearance(
  wire: Pick<Wire, 'color' | 'stripeHex' | 'netName'>,
  scheme?: WireColorStandardPreset
): { hex: string; stripeHex?: string } {
  const colorVal = (wire.color || '').trim();
  if (colorVal.startsWith('#')) {
    return { hex: colorVal, stripeHex: wire.stripeHex };
  }

  const lower = colorVal.toLowerCase();

  // Check active scheme entries by colorName or netPattern
  if (scheme?.entries) {
    const byName = scheme.entries.find(
      (e) => e.colorName.toLowerCase() === lower
    );
    if (byName) {
      return {
        hex: byName.hex,
        stripeHex: wire.stripeHex ?? byName.stripeHex,
      };
    }
  }

  // Check palette by colorName or legacy short code (BK, RD, BU, GN, GNYE, etc.)
  const paletteHit = WIRE_COLOR_PALETTE.find(
    (p) =>
      p.colorName.toLowerCase() === lower ||
      p.code.toLowerCase() === lower
  );
  if (paletteHit) {
    return {
      hex: paletteHit.hex,
      stripeHex: wire.stripeHex ?? paletteHit.stripeHex,
    };
  }

  // Legacy substring fallback
  if (lower.includes('green-yellow') || lower === 'gnye' || lower === 'gn') {
    return { hex: '#16A34A', stripeHex: wire.stripeHex ?? '#FACC15' };
  }
  if (lower.includes('blue-white') || lower === 'buwh') {
    return { hex: '#1D4ED8', stripeHex: wire.stripeHex ?? '#FFFFFF' };
  }
  if (lower.includes('red') || lower.includes('rd')) return { hex: '#DC2626' };
  if (lower.includes('yellow') || lower.includes('ye')) return { hex: '#EAB308' };
  if (lower.includes('light blue') || lower === 'lbu') return { hex: '#38BDF8' };
  if (lower.includes('blue') || lower.includes('bu')) return { hex: '#2563EB' };
  if (lower.includes('brown') || lower.includes('bn')) return { hex: '#92400E' };
  if (lower.includes('black') || lower.includes('bk')) return { hex: '#18181B' };
  if (lower.includes('gray') || lower.includes('grey') || lower.includes('gy')) return { hex: '#64748B' };
  if (lower.includes('orange') || lower.includes('og')) return { hex: '#F97316' };
  if (lower.includes('white') || lower.includes('wh')) return { hex: '#F8FAFC' };
  if (lower.includes('violet') || lower.includes('vt')) return { hex: '#8B5CF6' };
  if (lower.includes('pink') || lower.includes('pk')) return { hex: '#EC4899' };

  return { hex: '#E2E8F0', stripeHex: wire.stripeHex };
}

/**
 * Computes sRGB relative luminance (0 = black, 1 = white) for a #RRGGBB hex string.
 */
export function getRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0.5;
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = toLinear(parseInt(clean.slice(0, 2), 16));
  const g = toLinear(parseInt(clean.slice(2, 4), 16));
  const b = toLinear(parseInt(clean.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Resolves canvas-ready wire colors with automatic contrast adaptation
 * so Black wires are visible on Dark Mode (#14171c) and White wires are
 * visible on Light Mode (#fcfbf9), without mutating the underlying wire data.
 */
export function resolveCanvasWireAppearance(
  wire: Pick<Wire, 'color' | 'stripeHex' | 'netName'>,
  scheme: WireColorStandardPreset | undefined,
  theme: 'dark' | 'light'
): { hex: string; stripeHex?: string; casingHex?: string } {
  const base = resolveWireAppearance(wire, scheme);
  const lum = getRelativeLuminance(base.hex);

  if (theme === 'dark') {
    if (lum < 0.04) {
      // Black / near-black wire on dark canvas: add crisp silver casing so it stays recognizably black & visible
      return {
        hex: base.hex,
        stripeHex: base.stripeHex,
        casingHex: '#94A3B8',
      };
    }
    if (base.hex.toUpperCase() === '#92400E') {
      // Dark brown -> brighter amber-brown for dark canvas legibility
      return { hex: '#D97706', stripeHex: base.stripeHex };
    }
    if (base.hex.toUpperCase() === '#1D4ED8') {
      // Dark blue -> brighter royal blue for dark canvas legibility
      return { hex: '#3B82F6', stripeHex: base.stripeHex };
    }
    return base;
  }

  // Light mode: add subtle slate casing for white / very bright wires
  if (lum > 0.85) {
    return {
      hex: base.hex,
      stripeHex: base.stripeHex,
      casingHex: '#64748B',
    };
  }
  return base;
}

/**
 * Computes auto-colored wire fields for a net name under the active scheme.
 */
export function getAutoWireColorForNet(
  netName: string,
  scheme?: WireColorStandardPreset
): { color: string; stripeHex?: string } | null {
  const entry = matchWireColorEntry(netName, scheme);
  if (!entry) return null;
  return {
    color: entry.colorName,
    stripeHex: entry.stripeHex,
  };
}
