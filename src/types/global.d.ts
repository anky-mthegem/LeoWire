import type { LeoWireAPI } from '../../electron/preload';

declare global {
  interface Window {
    leowireAPI?: LeoWireAPI;
  }
}

export {};
