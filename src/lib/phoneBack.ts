const SETTINGS_BACK_SELECTOR = 'dialog.settings.is-section[open] .settings-back';

const CHAT_OVER_COURSE_SELECTOR = '.chat-over-scrim';

const ESCAPE_LAYER_SELECTOR = [
  '.acc-scrim',
  '.cd.open',
  '.ask-panel',
  '.simp-menu',
  '.term-ref-pop',
  '.cpane-menu-list',
  '.chat-viewer',
  '.chat-scrim',
  '.cpane-diagram:not(.is-closing)',
  '[aria-haspopup][aria-expanded="true"]'
].join(', ');

const SAME_LAYER_MILLISECONDS = 1000;

let lastLayer: { layer: Element; closedTime: number } | null = null;

function isStuckLayer(layer: Element, currentTime: number): boolean {
  return lastLayer?.layer === layer && currentTime - lastLayer.closedTime < SAME_LAYER_MILLISECONDS;
}

function readOpenDialog(): HTMLDialogElement | undefined {
  return [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')].at(-1);
}

function pressButton(selector: string): boolean {
  const button = document.querySelector<HTMLElement>(selector);
  button?.click();
  return button !== null;
}

function pressEscape(currentTime: number): boolean {
  const layer = document.querySelector(ESCAPE_LAYER_SELECTOR);
  if (!layer || isStuckLayer(layer, currentTime)) return false;
  lastLayer = { layer, closedTime: currentTime };
  const target = document.activeElement ?? document.body;
  target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  return true;
}

export function closeTopLayer(currentTime = Date.now()): boolean {
  if (pressButton(SETTINGS_BACK_SELECTOR)) return true;
  const dialog = readOpenDialog();
  if (dialog) {
    dialog.close();
    return true;
  }
  return pressEscape(currentTime) || pressButton(CHAT_OVER_COURSE_SELECTOR);
}
