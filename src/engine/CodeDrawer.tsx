import { X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { AskLayer } from './AskLayer';
import { useDialogFocus } from './codeDrawerHooks';
import { allRefs } from './codeRegistry';
import { CodeReferenceView } from './CodeReferenceView';
import { registerCodeOpener } from './kit';
import { SampleCodeView } from './SampleCodeView';

import type { CodeReference } from './codeTypes';
import type { AskSelection, CodeRequest } from '../types';

const listRegistryReferences = (request: CodeRequest | null): CodeReference[] =>
  request?.kind === 'registry' ? request.ids.flatMap((id) => allRefs[id] ?? []) : [];

const listTabs = (request: CodeRequest | null, references: CodeReference[]): { key: string; label: string }[] =>
  request?.kind === 'sample'
    ? request.tabs.map((tab) => ({ key: tab.key, label: tab.label }))
    : references.map((reference) => ({ key: reference.id, label: reference.symbol }));

export function CodeDrawer() {
  const [request, setRequest] = useState<CodeRequest | null>(null);
  const [tab, setTab] = useState(0);
  const bodyReference = useRef<HTMLDivElement>(null);
  const drawerReference = useRef<HTMLElement>(null);
  const open = request !== null;
  useDialogFocus(open, drawerReference);
  useEffect(() => {
    registerCodeOpener((nextRequest) => {
      setRequest(nextRequest);
      setTab(0);
    });
    return () => registerCodeOpener(null);
  }, []);
  useEffect(() => {
    if (!request) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setRequest(null);
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [request]);

  const references = listRegistryReferences(request);
  const tabs = listTabs(request, references);
  const askInChat = request?.askInChat;
  const askAboutCode = askInChat
    ? (selection: AskSelection) => {
        setRequest(null);
        askInChat(selection);
      }
    : null;
  const showStep = (step: number) => {
    if (request?.kind !== 'sample') return;
    setRequest(null);
    request.onShowStep(step);
  };
  const sampleTab = request?.kind === 'sample' ? request.tabs[tab] : undefined;
  return (
    <div className="cd-layer">
      <div className={`cd-scrim ${open ? 'open' : ''}`} onClick={() => setRequest(null)} />
      <aside
        ref={drawerReference}
        className={`cd ${open ? 'open' : ''} ${request?.kind === 'sample' ? 'is-sample' : ''}`}
        aria-hidden={!open}
        aria-modal={open}
        role="dialog"
        aria-label="Source code"
      >
        <div className="cd-handle" aria-hidden />
        {request && (
          <>
            <div className="cd-head">
              <div className="cd-top">
                <span className="cd-ctx">Source · {request.context}</span>
                <button
                  type="button"
                  className="copy-btn is-icon cd-close"
                  onClick={() => setRequest(null)}
                  aria-label="Close"
                >
                  <X aria-hidden />
                </button>
              </div>
              {tabs.length > 1 && (
                <div className="cd-tabs" role="tablist" aria-label="Code">
                  {tabs.map(({ key, label }, index) => (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={index === tab}
                      className={index === tab ? 'cd-tab on' : 'cd-tab'}
                      onClick={() => setTab(index)}
                    >
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <div className="cd-body" ref={bodyReference}>
              {request.kind === 'sample' && sampleTab !== undefined ? (
                <SampleCodeView request={request} tab={sampleTab} onShowStep={showStep} />
              ) : references[tab] !== undefined ? (
                <CodeReferenceView codeReference={references[tab]} context={request.context} />
              ) : (
                <p className="cd-missing">No source excerpt mapped here yet.</p>
              )}
            </div>
            <AskLayer proseReference={bodyReference} onAsk={askAboutCode} />
          </>
        )}
      </aside>
    </div>
  );
}
