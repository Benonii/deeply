import type { ShownToast, ToastOptions } from '../types';

let showMessage: ((toast: ShownToast) => void) | null = null;

export function registerToast(setter: ((toast: ShownToast) => void) | null) {
  showMessage = setter;
}

export function showToast(message: string, options: ToastOptions = {}) {
  showMessage?.({ message, ...options });
}
