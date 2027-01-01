import type { PhoneAppRequest } from '../types';

interface PhoneAppWindow {
  FarmNative?: { postMessage: (message: string) => void };
}

export function isPhoneApp(): boolean {
  return typeof document !== 'undefined' && document.documentElement.dataset.farmShell === 'android';
}

export function askPhoneApp(request: PhoneAppRequest): void {
  const appWindow: PhoneAppWindow = window as PhoneAppWindow;
  appWindow.FarmNative?.postMessage(JSON.stringify({ type: 'deeply', ...request }));
}
