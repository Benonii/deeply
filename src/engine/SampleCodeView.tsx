import { CodeXml, FileCode } from 'lucide-react';

import { CodeLinesTable } from './CodeLinesTable';
import { describeTabLines } from './codeDrawerTabs';
import { buildPrompt, CopyButton } from './kit';

import type { SampleCodeRequest, SampleCodeTab } from '../types';

interface SampleCodeViewProps {
  request: SampleCodeRequest;
  tab: SampleCodeTab;
  onShowStep: (step: number) => void;
}

const readTabCode = (tab: SampleCodeTab) => tab.lines.map((line) => line.text).join('\n');

export const SampleCodeView = ({ request, tab, onShowStep }: SampleCodeViewProps) => {
  const prompt = () =>
    buildPrompt(
      request.subject,
      [...request.path, tab.symbol],
      `This is ${tab.symbol} (${describeTabLines(tab)}) from a code sample in the course. ${tab.summary}\n\nWalk me through it line by line and what happens under the hood.\n\n\`\`\`${tab.lang}\n${readTabCode(tab)}\n\`\`\``
    );
  return (
    <>
      <div>
        <h2 className="cd-title" id="code-drawer-title">
          {tab.title}
        </h2>
        <div className="cd-path">
          <code>{tab.symbol}</code> · {describeTabLines(tab)}
        </div>
      </div>
      <p className="cd-summary">{tab.summary}</p>
      <CodeLinesTable
        lines={tab.lines}
        notes={new Map(tab.notes.map((note) => [note.line, note.text]))}
        lang={tab.lang}
      />
      {tab.usages.length > 0 && (
        <div className="cd-usages">
          <span className="cd-label">Used in</span>
          {tab.usages.map((usage) => (
            <button
              key={`${usage.step}:${usage.line}`}
              type="button"
              className="cd-usage"
              onClick={() => onShowStep(usage.step)}
            >
              <CodeXml aria-hidden />
              <span>
                {usage.stepNumber === null ? 'Helpers' : `Step ${usage.stepNumber}`} · line {usage.line}
              </span>
            </button>
          ))}
        </div>
      )}
      <div className="cd-actions">
        <CopyButton label="Copy as a prompt for Claude" shownLabel="Copy as a prompt" get={prompt} />
        <CopyButton label="Copy code" shownLabel="Copy code" icon={FileCode} get={() => readTabCode(tab)} />
      </div>
    </>
  );
};
