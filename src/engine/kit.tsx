import { Check as CheckIcon, ChevronLeft, ChevronRight, Copy, FileCode, Pause, Play, RotateCcw } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { readableText, SimplifiedView, SimplifyMenu, useSimplify } from './simplify';
import { writeCodeFence } from '../../convex/lib/fencedCode';
import { CodeRunner } from './CodeRunner';
import { CodeLanguageSwitch } from './CodeLanguageSwitch';
import { CodeLogicViews } from './CodeLogicViews';
import { CodeViewSwitch } from './CodeViewSwitch';
import { useCodeViews } from './codeViewHooks';
import { useChosenCodeLanguage } from './codeLanguage';
import { listCodeVersions, normalizeLanguage } from '../../convex/lib/codeVersions';
import { GlassLayer } from './GlassLayer';
import { highlight } from './highlight';
import { FlowEdgeLabel } from './FlowEdgeLabel';
import { FLOW_NODE_WIDTH, measureNode } from '../../convex/lib/flowGeometry';
import { fitNodeText, NODE_LABEL_CHARACTER_WIDTH, NODE_SUB_CHARACTER_WIDTH } from '../../convex/lib/flowGeometry';
import { routeFlowEdges } from '../../convex/lib/flowRouting';
import { Inline } from './md';
import { useQuickCheckAnswer } from './quickCheckHooks';
import { useLearningHost } from './learningHost';
import { registerToast, showToast } from './toast';

import type { FlowEdge, FlowNode, FlowStep, RunnableLanguage } from '../types';
import type { CodeRequest, LearningHost, SampleCodeRequest } from '../types';
import type { CodeLogic, CodeVariant } from '../../convex/lib/courseSchema';

export const ModuleContext = createContext<{ title: string; course?: string; subject: string }>({
  title: 'Deeply',
  subject: 'this topic'
});

function useBlockSimplify(label: string, getText: () => string) {
  const courseModule = useContext(ModuleContext);
  return useSimplify(getText, () => [courseModule.course, courseModule.title, label].filter(Boolean).join(' › '));
}

export function buildPrompt(subject: string, path: string[], body: string) {
  return `I'm studying ${subject}. Explain this part in more depth, check my understanding, and give me an example:\n\n[${path.join(' › ')}]\n\n${body.trim()}\n`;
}

let codeOpener: ((request: CodeRequest) => void) | null = null;
export function registerCodeOpener(opener: ((request: CodeRequest) => void) | null) {
  codeOpener = opener;
}
export function openCode(ids: string[], context: string, learningHost: LearningHost | null = null) {
  codeOpener?.({ kind: 'registry', ids, context, askInChat: learningHost?.askInChat ?? null });
}
export function openSampleCode(request: SampleCodeRequest) {
  codeOpener?.(request);
}

export function Toaster() {
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    registerToast(setMessage);
    return () => {
      registerToast(null);
    };
  }, []);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(null), 1800);
    return () => clearTimeout(timer);
  }, [message]);
  return (
    <div className={`toast ${message ? 'show' : ''}`} role="status">
      {message}
    </div>
  );
}

export async function copyText(text: string, label = 'Copied — paste it to Claude') {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    document.body.appendChild(textArea);
    textArea.select();
    document.execCommand('copy');
    textArea.remove();
  }
  showToast(label);
}

export function CopyButton({
  get,
  label = 'Copy',
  title,
  icon: CopyIcon = Copy,
  shownLabel
}: {
  get: () => string;
  label?: string;
  title?: string;
  icon?: LucideIcon;
  shownLabel?: string;
}) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={`copy-btn ${shownLabel === undefined ? 'is-icon' : ''} ${done ? 'done' : ''}`}
      aria-label={done ? 'Copied' : label}
      title={title ?? label}
      onClick={(event) => {
        event.stopPropagation();
        copyText(get());
        setDone(true);
        setTimeout(() => setDone(false), 1200);
      }}
    >
      {done ? <CheckIcon size={14} aria-hidden /> : <CopyIcon size={14} aria-hidden />}
      {shownLabel !== undefined && <span>{shownLabel}</span>}
    </button>
  );
}

export function Copyable({
  label,
  children,
  className = '',
  extra,
  heading,
  isBarInHeader = false
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
  extra?: string;
  heading?: React.ReactNode;
  isBarInHeader?: boolean;
}) {
  const copyableReference = useRef<HTMLDivElement>(null);
  const courseModule = useContext(ModuleContext);
  const body = () => readableText(copyableReference.current?.querySelector('.copyable-body') as HTMLElement);
  const simp = useBlockSimplify(label, body);
  const bar = (
    <div className="copyable-bar">
      <SimplifyMenu onPick={simp.run} busy={simp.state.kind === 'loading'} />
      <CopyButton
        get={() =>
          buildPrompt(courseModule.subject, [courseModule.title, label], body() + (extra ? `\n\n${extra}` : ''))
        }
      />
    </div>
  );
  return (
    <div
      className={`copyable ${className} ${simp.state.kind !== 'idle' ? 'is-simplified' : ''}`}
      ref={copyableReference}
    >
      {isBarInHeader ? (
        <div className="copyable-head">
          {heading}
          {bar}
        </div>
      ) : (
        bar
      )}
      <div className="copyable-body">{children}</div>
      <SimplifiedView state={simp.state} onClose={simp.clear} onLevel={simp.run} />
    </div>
  );
}

export function Section({
  id,
  title,
  children,
  readSource
}: {
  id: string;
  title: string;
  children: React.ReactNode;
  readSource?: () => string;
}) {
  const sectionReference = useRef<HTMLElement>(null);
  const courseModule = useContext(ModuleContext);
  const text = () => readSource?.() ?? readableText(sectionReference.current);
  const simp = useBlockSimplify(title, text);
  return (
    <section className="section reveal" id={id} ref={sectionReference}>
      <header className="section-head">
        <h2>{title}</h2>
        <span className="section-actions">
          <SimplifyMenu onPick={simp.run} busy={simp.state.kind === 'loading'} />
          <CopyButton
            label="Copy section"
            get={() => buildPrompt(courseModule.subject, [courseModule.title, title], text())}
          />
        </span>
      </header>
      <SimplifiedView state={simp.state} onClose={simp.clear} onLevel={simp.run} />
      {children}
    </section>
  );
}

type CalloutKind = 'insight' | 'warn' | 'deep' | 'analogy' | 'rule';
const calloutLabel: Record<CalloutKind, string> = {
  insight: 'Key insight',
  warn: 'Gotcha',
  deep: 'Under the hood',
  analogy: 'Mental model',
  rule: 'Rule of thumb'
};
export function Callout({
  kind = 'insight',
  title,
  children
}: {
  kind?: CalloutKind;
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <Copyable label={title ?? calloutLabel[kind]} className={`callout callout-${kind}`}>
      {(kind === 'insight' || kind === 'warn') && <GlassLayer />}
      <div className="callout-kicker">{calloutLabel[kind]}</div>
      {title && <div className="callout-title">{title}</div>}
      <div className="callout-text">{children}</div>
    </Copyable>
  );
}

export function KeyTerms({ terms }: { terms: { term: string; def: React.ReactNode }[] }) {
  return (
    <Copyable label="Key terms" className="terms" isBarInHeader>
      <dl>
        {terms.map((term) => (
          <div key={term.term} className="term">
            <dt>{term.term}</dt>
            <dd>{term.def}</dd>
          </div>
        ))}
      </dl>
    </Copyable>
  );
}

export function Compare({ head, rows, caption }: { head: string[]; rows: React.ReactNode[][]; caption?: string }) {
  return (
    <Copyable
      label={caption ?? 'Comparison table'}
      className="compare"
      heading={caption && <div className="compare-cap">{caption}</div>}
      isBarInHeader
    >
      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              {head.map((heading) => (
                <th key={heading}>{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex}>
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Copyable>
  );
}

export function Code({
  code,
  title,
  lang = 'ts',
  note,
  runnable,
  expectedOutput,
  variants,
  logic
}: {
  code: string;
  title?: string;
  lang?: string;
  note?: React.ReactNode;
  runnable?: RunnableLanguage;
  expectedOutput?: string;
  variants?: CodeVariant[];
  logic?: CodeLogic;
}) {
  const courseModule = useContext(ModuleContext);
  const codeViews = useCodeViews(courseModule.course ?? courseModule.title, logic);
  const learningHost = useLearningHost();
  const chosenLanguage = useChosenCodeLanguage();
  const versions = listCodeVersions({ type: 'code', lang, code, runnable, expectedOutput, variants });
  const shown = versions.find((version) => normalizeLanguage(version.lang) === chosenLanguage) ?? versions[0];
  const body = shown.code.replace(/^\n/, '').replace(/\s+$/, '');
  const highlighted = useMemo(() => highlight(body, shown.lang), [body, shown.lang]);
  const noteReference = useRef<HTMLDivElement>(null);
  const simp = useBlockSimplify(
    title ?? 'code',
    () =>
      `Explain what this code does.\n\n${title ? `${title}\n\n` : ''}${writeCodeFence(shown.lang, body, shown.runnable)}\n\n${readableText(noteReference.current)}`
  );
  return (
    <figure className={logic ? 'code has-logic' : 'code'}>
      <figcaption>
        <span className="code-title">{title ?? shown.lang}</span>
        {codeViews.views.length > 1 && (
          <CodeViewSwitch views={codeViews.views} shownView={codeViews.view} onChoose={codeViews.chooseView} />
        )}
        <span className="code-actions">
          {versions.length > 1 && <CodeLanguageSwitch versions={versions} shownLanguage={shown.lang} />}
          <SimplifyMenu onPick={simp.run} busy={simp.state.kind === 'loading'} />
          <CopyButton label="Copy raw code" icon={FileCode} get={() => body} />
          <CopyButton
            label="Copy code as a prompt for Claude"
            get={() =>
              buildPrompt(
                courseModule.subject,
                [courseModule.title, title ?? 'code'],
                'Walk me through this code line by line and what happens under the hood:\n\n```' +
                  shown.lang +
                  '\n' +
                  body +
                  '\n```'
              )
            }
          />
        </span>
      </figcaption>
      {logic ? (
        <CodeLogicViews
          logic={logic}
          view={codeViews.view}
          version={shown}
          code={body}
          stepPick={codeViews.stepPick}
          onPickStep={codeViews.pickStep}
          onShowCode={codeViews.showStepCode}
          onOpenCode={(context, tabs) =>
            openSampleCode({
              kind: 'sample',
              context,
              tabs,
              subject: courseModule.subject,
              path: [courseModule.title, title ?? 'code'],
              askInChat: learningHost?.askInChat ?? null,
              onShowStep: codeViews.showStepCode
            })
          }
        />
      ) : shown.runnable ? (
        <CodeRunner
          key={body}
          language={shown.runnable}
          lang={shown.lang}
          code={body}
          expectedOutput={shown.expectedOutput}
        />
      ) : (
        <pre>
          <code>{highlighted}</code>
        </pre>
      )}
      {note && (
        <div className="code-note" ref={noteReference}>
          {note}
        </div>
      )}
      <SimplifiedView state={simp.state} onClose={simp.clear} onLevel={simp.run} />
    </figure>
  );
}

export function Flow({
  title,
  nodes,
  edges,
  steps,
  width = 1000,
  height = 420,
  caption,
  showsActions = true,
  selectsStepOnNodeTap = false
}: {
  title: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  steps: FlowStep[];
  width?: number;
  height?: number;
  caption?: string;
  showsActions?: boolean;
  selectsStepOnNodeTap?: boolean;
}) {
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const courseModule = useContext(ModuleContext);
  const learningHost = useLearningHost();
  const step = steps[stepIndex];
  const isLastStep = stepIndex === steps.length - 1;
  const playLabel = playing ? 'Pause' : isLastStep ? 'Replay' : 'Play';
  const PlayIcon = playing ? Pause : isLastStep ? RotateCcw : Play;
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      if (stepIndex < steps.length - 1) setStepIndex(stepIndex + 1);
      else setPlaying(false);
    }, 3400);
    return () => clearTimeout(timer);
  }, [playing, stepIndex, steps.length]);

  const canvasReference = useRef<HTMLDivElement>(null);
  const centeredStepReference = useRef<number | null>(null);
  useEffect(() => {
    const canvas = canvasReference.current;
    const activeNodes = nodes.filter((node) => steps[stepIndex]?.nodes?.includes(node.id));
    if (centeredStepReference.current === stepIndex) return;
    centeredStepReference.current = stepIndex;
    if (!canvas || activeNodes.length === 0 || canvas.scrollWidth <= canvas.clientWidth) return;
    const left = Math.min(...activeNodes.map((node) => node.x));
    const right = Math.max(...activeNodes.map((node) => node.x + (node.w ?? FLOW_NODE_WIDTH)));
    const pixelsPerUnit = canvas.scrollWidth / width;
    const centerInPixels = ((left + right) / 2) * pixelsPerUnit;
    canvas.scrollTo({ left: centerInPixels - canvas.clientWidth / 2, behavior: 'smooth' });
  }, [stepIndex, nodes, steps, width]);

  const openEdgeCode = (edge: FlowEdge) =>
    openCode(edge.code ?? [], `${title}: ${edge.label ?? `${edge.from} → ${edge.to}`}`, learningHost);
  const paths = useMemo(() => routeFlowEdges(nodes, edges, { width, height }), [nodes, edges, width, height]);

  const simp = useBlockSimplify(title, () => describe());
  const describe = () =>
    `Diagram: ${title}\nComponents: ${nodes.map((node) => node.label + (node.sub ? ` (${node.sub})` : '')).join(', ')}\n\n` +
    steps.map((step, index) => `${index + 1}. ${step.title} — ${step.text}`).join('\n') +
    `\n\nI'm currently on step ${stepIndex + 1}: "${step.title}".`;

  return (
    <figure className="flow reveal">
      <figcaption className="flow-head">
        <div>
          <div className="flow-kicker">Interactive diagram</div>
          <div className="flow-title">{title}</div>
        </div>
        {showsActions && (
          <span className="section-actions">
            <SimplifyMenu onPick={simp.run} busy={simp.state.kind === 'loading'} />
            <CopyButton
              label="Copy diagram"
              get={() => buildPrompt(courseModule.subject, [courseModule.title, title], describe())}
            />
          </span>
        )}
      </figcaption>
      <SimplifiedView state={simp.state} onClose={simp.clear} onLevel={simp.run} />
      <div className="flow-canvas" ref={canvasReference}>
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title}>
          <defs>
            <marker
              id="arrow"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M0,0 L10,5 L0,10 z" className="arrow-head" />
            </marker>
            <marker
              id="arrow-on"
              viewBox="0 0 10 10"
              refX="9"
              refY="5"
              markerWidth="7"
              markerHeight="7"
              orient="auto-start-reverse"
            >
              <path d="M0,0 L10,5 L0,10 z" className="arrow-head on" />
            </marker>
          </defs>
          {paths.map(({ edge, path: pathData }) => {
            const on = step.edges?.includes(edge.id);
            const hasCode = !!edge.code?.length;
            return (
              <g
                key={edge.id}
                className={`edge ${on ? 'on' : ''} ${hasCode ? 'has-code' : ''}`}
                onClick={hasCode ? () => openEdgeCode(edge) : undefined}
              >
                {hasCode && (
                  <path d={pathData} className="edge-hit">
                    <title>Show the code for this hop</title>
                  </path>
                )}
                <path
                  id={`p-${title}-${edge.id}`.replace(/\W/g, '')}
                  d={pathData}
                  markerEnd={`url(#${on ? 'arrow-on' : 'arrow'})`}
                />
                {on && (
                  <circle r="6" className="packet">
                    <animateMotion dur="1.6s" repeatCount="indefinite" path={pathData} />
                  </circle>
                )}
              </g>
            );
          })}
          {nodes.map((node) => {
            const box = measureNode(node);
            const nodeWidth = box.right - box.left;
            const nodeHeight = box.bottom - box.top;
            const on = step.nodes?.includes(node.id);
            const hasCode = !!node.code?.length;
            const nodeStepIndex = selectsStepOnNodeTap
              ? steps.findIndex((candidate) => candidate.nodes?.includes(node.id))
              : -1;
            const activateNode = hasCode
              ? () => openCode(node.code!, `${title}: ${node.label}`, learningHost)
              : nodeStepIndex >= 0
                ? () => {
                    setPlaying(false);
                    setStepIndex(nodeStepIndex);
                  }
                : undefined;
            const nodeActionLabel = hasCode
              ? `Show source for ${node.label}`
              : `Go to step ${nodeStepIndex + 1}, where ${node.label} comes in`;
            return (
              <g
                key={node.id}
                className={`node tone-${node.tone ?? 'plain'} ${on ? 'on' : ''} ${hasCode ? 'has-code' : ''} ${activateNode && !hasCode ? 'has-step' : ''}`}
                transform={`translate(${node.x},${node.y})`}
                onClick={activateNode}
                onKeyDown={
                  activateNode
                    ? (event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          activateNode();
                        }
                      }
                    : undefined
                }
                tabIndex={activateNode ? 0 : undefined}
                role={activateNode ? 'button' : undefined}
                aria-label={activateNode ? nodeActionLabel : undefined}
              >
                <rect width={nodeWidth} height={nodeHeight} rx="12" />
                {hasCode && (
                  <g className="code-badge" transform={`translate(${nodeWidth - 30},-9)`}>
                    <rect width="34" height="18" rx="9" />
                    <text x="17" y="12.5" textAnchor="middle">
                      {'</>'}
                    </text>
                  </g>
                )}
                <text
                  x={nodeWidth / 2}
                  y={node.sub ? nodeHeight / 2 - 4 : nodeHeight / 2 + 5}
                  textAnchor="middle"
                  className="node-label"
                  {...fitNodeText(node.label, NODE_LABEL_CHARACTER_WIDTH, nodeWidth)}
                >
                  {node.label}
                </text>
                {node.sub && (
                  <text
                    x={nodeWidth / 2}
                    y={nodeHeight / 2 + 15}
                    textAnchor="middle"
                    className="node-sub"
                    {...fitNodeText(node.sub, NODE_SUB_CHARACTER_WIDTH, nodeWidth)}
                  >
                    {node.sub}
                  </text>
                )}
              </g>
            );
          })}
          {paths.map(({ edge, label }) =>
            label ? (
              <FlowEdgeLabel
                key={edge.id}
                label={label}
                isActive={!!step.edges?.includes(edge.id)}
                onOpenCode={edge.code?.length ? () => openEdgeCode(edge) : undefined}
              />
            ) : null
          )}
        </svg>
      </div>
      <div className="flow-steps">
        <div className="flow-controls">
          <button
            onClick={() => {
              setPlaying(false);
              setStepIndex(Math.max(0, stepIndex - 1));
            }}
            disabled={stepIndex === 0}
            aria-label="Previous step"
            title="Previous step"
          >
            <ChevronLeft size={16} aria-hidden />
          </button>
          <button
            className="play"
            aria-label={playLabel}
            title={playLabel}
            onClick={() => {
              if (stepIndex === steps.length - 1) setStepIndex(0);
              setPlaying(!playing);
            }}
          >
            <PlayIcon size={15} aria-hidden />
          </button>
          <button
            onClick={() => {
              setPlaying(false);
              setStepIndex(Math.min(steps.length - 1, stepIndex + 1));
            }}
            disabled={stepIndex === steps.length - 1}
            aria-label="Next step"
            title="Next step"
          >
            <ChevronRight size={16} aria-hidden />
          </button>
          <div className="dots">
            {steps.map((_, index) => (
              <button
                key={index}
                className={index === stepIndex ? 'on' : index < stepIndex ? 'past' : ''}
                onClick={() => {
                  setPlaying(false);
                  setStepIndex(index);
                }}
                aria-label={`Step ${index + 1}`}
              />
            ))}
          </div>
        </div>
        <div className="flow-text" key={stepIndex}>
          <div className="flow-step-n">
            Step {stepIndex + 1} / {steps.length}
          </div>
          <div className="flow-step-title">{step.title}</div>
          <p>
            <Inline text={step.text} />
          </p>
        </div>
      </div>
      {(nodes.some((node) => node.code?.length) || edges.some((edge) => edge.code?.length)) && (
        <div className="flow-caption code-hint">
          <span className="code-mark">{'</>'}</span> Click a marked box or arrow to read the real {courseModule.subject}{' '}
          source behind it.
        </div>
      )}
      {caption && <div className="flow-caption">{caption}</div>}
    </figure>
  );
}

export function Diagram({
  title,
  describe,
  height = 360,
  children,
  caption
}: {
  title: string;
  describe: string;
  height?: number;
  children: React.ReactNode;
  caption?: string;
}) {
  const courseModule = useContext(ModuleContext);
  const simp = useBlockSimplify(title, () => `Diagram: ${title}\n${describe}${caption ? `\n${caption}` : ''}`);
  return (
    <figure className="flow reveal">
      <figcaption className="flow-head">
        <div>
          <div className="flow-kicker">Diagram</div>
          <div className="flow-title">{title}</div>
        </div>
        <span className="section-actions">
          <SimplifyMenu onPick={simp.run} busy={simp.state.kind === 'loading'} />
          <CopyButton
            label="Copy diagram"
            get={() => buildPrompt(courseModule.subject, [courseModule.title, title], describe)}
          />
        </span>
      </figcaption>
      <SimplifiedView state={simp.state} onClose={simp.clear} onLevel={simp.run} />
      <div className="flow-canvas static">
        <svg viewBox={`0 0 1000 ${height}`} role="img" aria-label={title}>
          {children}
        </svg>
      </div>
      {caption && <div className="flow-caption">{caption}</div>}
    </figure>
  );
}

export function Check({
  question,
  options,
  answer,
  explain,
  checkId,
  onAnswer
}: {
  question: string;
  options: string[];
  answer: number;
  explain: string;
  checkId?: string;
  onAnswer?: (choice: number, isCorrect: boolean) => void;
}) {
  const { pick, choose, clear } = useQuickCheckAnswer({ checkId, question, optionCount: options.length });
  const courseModule = useContext(ModuleContext);
  const simp = useBlockSimplify(
    'Quick check',
    () =>
      `Rephrase this quiz question in plainer words without giving away the answer.\n\nQuestion: ${question}\nOptions:\n${options.map((option, index) => `${String.fromCharCode(65 + index)}. ${option}`).join('\n')}${pick !== null ? `\n\nExplanation: ${explain}` : ''}`
  );
  return (
    <div className="check reveal">
      <div className="check-head">
        <span className="check-kicker">Quick check</span>
        <span className="section-actions">
          <SimplifyMenu onPick={simp.run} busy={simp.state.kind === 'loading'} />
          <CopyButton
            get={() =>
              buildPrompt(
                courseModule.subject,
                [courseModule.title, 'Quick check'],
                `Question: ${question}\nOptions:\n${options.map((option, index) => `${String.fromCharCode(65 + index)}. ${option}`).join('\n')}\n${pick !== null ? `I picked ${String.fromCharCode(65 + pick)}. Correct is ${String.fromCharCode(65 + answer)}.` : ''}\nExplanation given: ${explain}\nWhy is that right, and why are the others wrong?`
              )
            }
          />
        </span>
      </div>
      <SimplifiedView state={simp.state} onClose={simp.clear} onLevel={simp.run} />
      <div className="check-q">
        <Inline text={question} />
      </div>
      <div className="check-opts">
        {options.map((option, index) => (
          <button
            key={index}
            disabled={pick !== null}
            className={pick === null ? '' : index === answer ? 'right' : index === pick ? 'wrong' : 'dim'}
            onClick={() => {
              choose(index, index === answer);
              onAnswer?.(index, index === answer);
            }}
          >
            <span className="opt-letter">{String.fromCharCode(65 + index)}</span>
            <span>
              <Inline text={option} />
            </span>
          </button>
        ))}
      </div>
      {pick !== null && (
        <div className={`check-explain ${pick === answer ? 'ok' : 'no'}`}>
          <strong>{pick === answer ? 'Correct.' : 'Not quite.'}</strong> <Inline text={explain} />
          <button className="link" onClick={clear}>
            Try again
          </button>
        </div>
      )}
    </div>
  );
}

export const InlineCode = ({ children }: { children: React.ReactNode }) => <code className="ic">{children}</code>;

export type Module = {
  id: string;
  n: number;
  title: string;
  kicker: string;
  minutes: number;
  summary: string;
  Component: React.FC;
};
