import { FileText, Library, PlayCircle } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';

import { listCourseResources } from './paneResources';
import { useShortcutLabel, useShortcuts } from '../lib/shortcutHooks';
import { usePopover } from '../lib/usePopover';

import type { ShellModule } from '../platform/model';

interface PaneResourcesProps {
  modules: ShellModule[];
}

export const PaneResources = ({ modules }: PaneResourcesProps) => {
  const { isOpen, setIsOpen, rootReference } = usePopover<HTMLDivElement>();
  const popoverID = useId();
  const resourcesKeys = useShortcutLabel('toggle-resources');
  const buttonReference = useRef<HTMLButtonElement>(null);
  const returnFocusReference = useRef<HTMLElement | null>(null);
  useShortcuts({
    'toggle-resources': () => {
      if (!isOpen) {
        returnFocusReference.current = document.activeElement as HTMLElement | null;
        buttonReference.current?.focus();
      }
      setIsOpen(!isOpen);
    }
  });
  useEffect(() => {
    if (isOpen) return;
    const isFocusLeftBehind = [document.body, buttonReference.current].includes(document.activeElement as HTMLElement);
    if (isFocusLeftBehind) returnFocusReference.current?.focus({ preventScroll: true });
    returnFocusReference.current = null;
  }, [isOpen]);
  const groups = listCourseResources(modules);
  return (
    <div className="cpane-menu cpane-resources" ref={rootReference}>
      <button
        ref={buttonReference}
        className="cpane-button"
        type="button"
        aria-label="Videos and articles in this course"
        data-tooltip="Videos and articles"
        data-shortcut={resourcesKeys}
        data-shortcut-id="toggle-resources"
        aria-expanded={isOpen}
        aria-controls={popoverID}
        onClick={() => setIsOpen(!isOpen)}
      >
        <Library className="cpane-icon" size={16} strokeWidth={1.75} aria-hidden />
      </button>
      {isOpen && (
        <div id={popoverID} className="cpane-menu-list cpane-resources-list">
          <p className="cpane-resources-head">Videos and articles</p>
          {groups.length === 0 && <p className="cpane-resources-empty">This course has no videos or articles yet.</p>}
          {groups.map((group) => (
            <section key={group.moduleId} className="cpane-resources-group" aria-label={group.moduleTitle}>
              <p className="cpane-resources-module">
                {group.moduleNumber}. {group.moduleTitle}
              </p>
              {group.resources.map((resource) => {
                const ResourceIcon = resource.kind === 'video' ? PlayCircle : FileText;
                return (
                  <a
                    key={resource.href}
                    className="cpane-menu-item cpane-resource"
                    href={resource.href}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <ResourceIcon size={16} strokeWidth={1.75} aria-hidden />
                    <span className="cpane-resource-text">
                      <span className="cpane-resource-title">{resource.title}</span>
                      <span className="cpane-resource-detail">{resource.detail}</span>
                    </span>
                  </a>
                );
              })}
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
