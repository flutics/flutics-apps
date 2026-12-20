import { demoCsvBundle } from './demoSeed';

declare global {
  interface Window {
    __FLUTICS_IMPORT_DEMO_CSV__?: (suffix?: string) => ReturnType<typeof demoCsvBundle>;
  }
}

window.__FLUTICS_IMPORT_DEMO_CSV__ = demoCsvBundle;