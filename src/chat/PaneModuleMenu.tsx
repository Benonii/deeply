import { useEffect, useId, useRef, useState } from 'react';

import { PaneIcon } from './PaneIcon';

import type { KeyboardEvent, ReactNode } from 'react';
import type { ShellModule } from '../platform/model';

interface PaneModuleMenuProps {
  modules: ShellModule[];
  index: number;
  label: ReactNode;
  className: string;
  onSelect: (index: number) => void;
  footer?: ReactNode;
}

const MODULE_STATUS_LABELS: Record<ShellModule['status'], string> = {
  ready: '',
  pending: 'not written yet',
  writing: 'being written',
  failed: 'failed'
};

const MENU_ITEM_SELECTOR = '[role="menuitem"], [role="menuitemradio"]';

function focusMenuItem(list: HTMLElement | null, position: number) {
  const menuItems = [...(list?.querySelectorAll<HTMLElement>(MENU_ITEM_SELECTOR) ?? [])];
  if (menuItems.length === 0) return;
  menuItems[(position + menuItems.length) % menuItems.length]?.focus();
}

function readFocusedPosition(list: HTMLElement): number {
  return [...list.querySelectorAll(MENU_ITEM_SELECTOR)].indexOf(document.activeElement as Element);
}

export const PaneModuleMenu = ({ modules, index, label, className, onSelect, footer }: PaneModuleMenuProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const menuID = useId();
  const rootReference = useRef<HTMLDivElement>(null);
  const listReference = useRef<HTMLDivElement>(null);
  const triggerReference = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    focusMenuItem(listReference.current, index);
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (!rootReference.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsidePress);
    return () => document.removeEventListener('pointerdown', closeOnOutsidePress);
  }, [isOpen, index]);

  const closeMenu = () => {
    setIsOpen(false);
    triggerReference.current?.focus();
  };
  const moveFocus = (event: KeyboardEvent<HTMLDivElement>) => {
    const list = event.currentTarget;
    const steps: Record<string, number> = {
      ArrowDown: readFocusedPosition(list) + 1,
      ArrowUp: readFocusedPosition(list) - 1,
      Home: 0,
      End: -1
    };
    if (event.key in steps) {
      event.preventDefault();
      focusMenuItem(list, steps[event.key] ?? 0);
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
    }
    if (event.key === 'Tab') setIsOpen(false);
  };

  return (
    <div className="cpane-menu" ref={rootReference}>
      <button
        ref={triggerReference}
        className={className}
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuID : undefined}
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className="cpane-menu-label">{label}</span>
        <PaneIcon name="menu" />
      </button>
      {isOpen && (
        <div className="cpane-menu-list" id={menuID} role="menu" ref={listReference} onKeyDown={moveFocus}>
          {modules.map((courseModule, position) => (
            <button
              key={courseModule.id}
              className="cpane-menu-item"
              type="button"
              role="menuitem"
              aria-current={position === index ? 'true' : undefined}
              onClick={() => {
                closeMenu();
                onSelect(position);
              }}
            >
              <span className="cpane-menu-n">{String(position + 1).padStart(2, '0')}</span>
              <span className="cpane-menu-title">{courseModule.title}</span>
              {MODULE_STATUS_LABELS[courseModule.status] && (
                <span className="cpane-menu-state">{MODULE_STATUS_LABELS[courseModule.status]}</span>
              )}
            </button>
          ))}
          {footer}
        </div>
      )}
    </div>
  );
};
