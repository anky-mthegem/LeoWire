import { SymbolDefinition, PartRecord } from '../types/schema';
import { SIEMENS_S7_1200_PART } from './parts/siemensS71200';
import { SPECIAL_SYMBOLS } from './symbols/specialSymbols';
import { POWER_PROTECTION_SYMBOLS } from './symbols/powerProtectionSymbols';
import { CONTROL_SWITCH_MOTOR_SYMBOLS } from './symbols/controlSwitchMotorSymbols';
import { TERMINAL_PLC_METER_ELEC_FLUID_SYMBOLS } from './symbols/terminalPlcMeterElecFluidSymbols';

export const GRID_SIZE = 20; // 20px = 4mm scaled

export const SYMBOL_LIBRARY: SymbolDefinition[] = [
  ...POWER_PROTECTION_SYMBOLS,
  ...CONTROL_SWITCH_MOTOR_SYMBOLS,
  ...TERMINAL_PLC_METER_ELEC_FLUID_SYMBOLS,
  ...SPECIAL_SYMBOLS,
];

export const SYMBOL_MAP: Record<string, SymbolDefinition> = Object.fromEntries(
  SYMBOL_LIBRARY.map((s) => [s.id, s])
);

export const DEFAULT_PARTS_DATABASE: PartRecord[] = [
  SIEMENS_S7_1200_PART,
  { partNumber: '3RV2011-1JA10', manufacturer: 'Siemens', description: 'Circuit Breaker Size S00 7-10A', category: 'Breakers & Fuses', voltageRating: '400V', currentRating: '10A', dimensionsMm: { w: 45, h: 97, d: 96 }, mountType: 'DIN' },
  { partNumber: '3RT2016-1BB41', manufacturer: 'Siemens', description: 'Power Contactor AC-3 4kW/400V 24VDC', category: 'Coils & Relays', voltageRating: '24VDC', currentRating: '9A', dimensionsMm: { w: 45, h: 58, d: 73 }, mountType: 'DIN' },
  { partNumber: '3RU2116-1HB0', manufacturer: 'Siemens', description: 'Thermal Overload Relay 5.5-8.0A', category: 'Breakers & Fuses', voltageRating: '690V', currentRating: '8A', dimensionsMm: { w: 45, h: 76, d: 70 }, mountType: 'DIN' },
  { partNumber: '5SY6106-7', manufacturer: 'Siemens', description: 'MCB 1-Pole 6A Type C', category: 'Breakers & Fuses', voltageRating: '230V', currentRating: '6A', dimensionsMm: { w: 18, h: 90, d: 70 }, mountType: 'DIN' },
  { partNumber: 'SITOP-PSU100S-24V/5A', manufacturer: 'Siemens', description: 'Stabilized Power Supply 230VAC/24VDC 5A', category: 'Power', voltageRating: '24VDC', currentRating: '5A', dimensionsMm: { w: 50, h: 125, d: 120 }, mountType: 'DIN' },
  { partNumber: '1LE1001-1AB42', manufacturer: 'Siemens', description: '3-Phase Induction Motor 4.0kW IE3', category: 'Motors', voltageRating: '400V', currentRating: '8.2A', dimensionsMm: { w: 220, h: 200, d: 300 }, mountType: 'Plate' },
  { partNumber: '3SU1102-0AB40-1BA0', manufacturer: 'Siemens', description: 'Pushbutton Green 22mm 1NO', category: 'Pushbuttons & Switches', voltageRating: '24VDC', currentRating: '10A', dimensionsMm: { w: 30, h: 40, d: 50 }, mountType: 'Door' },
  { partNumber: '3SU1102-0AB20-1CA0', manufacturer: 'Siemens', description: 'Pushbutton Red 22mm 1NC', category: 'Pushbuttons & Switches', voltageRating: '24VDC', currentRating: '10A', dimensionsMm: { w: 30, h: 40, d: 50 }, mountType: 'Door' },
  { partNumber: '3SU1100-1HB20-1CG0', manufacturer: 'Siemens', description: 'Emergency Stop Mushroom 40mm 1NC', category: 'Pushbuttons & Switches', voltageRating: '24VDC', currentRating: '10A', dimensionsMm: { w: 40, h: 40, d: 55 }, mountType: 'Door' },
  { partNumber: '3SU1102-6AA40-1AA0', manufacturer: 'Siemens', description: 'Indicator Light Green LED 24V', category: 'Motors', voltageRating: '24VDC', currentRating: '20mA', dimensionsMm: { w: 30, h: 30, d: 45 }, mountType: 'Door' },
  { partNumber: '280-901', manufacturer: 'WAGO', description: '2-Conductor Through Terminal 2.5mm² Gray', category: 'Terminals', voltageRating: '800V', currentRating: '24A', dimensionsMm: { w: 5, h: 53, d: 30 }, mountType: 'DIN' },
  { partNumber: '280-907', manufacturer: 'WAGO', description: '2-Conductor Ground Terminal 2.5mm² GN/YE', category: 'Terminals', voltageRating: '800V', currentRating: '24A', dimensionsMm: { w: 5, h: 53, d: 30 }, mountType: 'DIN' },
];
