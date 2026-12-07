import type { LifeOSApi } from '../../shared/ipc';

declare global {
  interface Window {
    lifeos: LifeOSApi;
  }
}

export {};
