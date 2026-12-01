import { FileText, Library, PlayCircle } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';

import { listModuleResources } from './paneResources';

import type { ModulePack } from '../../convex/lib/courseSchema';

interface PaneResourcesProps {
  pack: ModulePack | undefined;
}

export const PaneResources = ({ pack }: PaneResourcesProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const popoverID = useId();
  const rootReference = useRef<HTMLDivElement>(null);
  const resources = listModuleResources(pack);
  useEffect(() => {
    if (!isOpen) return;
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (!rootReference.current?.contains(event.target as Node)) setIsOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsidePress);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsidePress);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isOpen]);
  return (
    <div className="cpane-menu cpane-resources" ref={rootReference}>
      <button
        className="cpane-button"
        type="button"
        aria-label="Videos and articles for this module"
        data-tooltip="Videos and articles"
        aria-expanded={isOpen}
        aria-controls={popoverID}
        onClick={() => setIsOpen(!isOpen)}
      >
        <Library className="cpane-icon" size={16} strokeWidth={1.75} aria-hidden />
      </button>
      {isOpen && (
        <div id={popoverID} className="cpane-menu-list cpane-resources-list">
          <p className="cpane-resources-head">Videos and articles</p>
          {resources.length === 0 && (
            <p className="cpane-resources-empty">This module has no videos or articles yet.</p>
          )}
          {resources.map((resource) => {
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
        </div>
      )}
    </div>
  );
};
