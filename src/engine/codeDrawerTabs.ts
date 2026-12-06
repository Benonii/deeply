import { describeRange } from '../../convex/checks/codeLogic/lines';
import { normalizeIdentifier, readLanguageEntry } from '../../convex/lib/codeLogicRun';
import { describeParty, readMessageRange } from './codeSequence';
import { numberSteps } from './codeViews';

import type { CodeDiagramMessage, CodeDiagramParty, CodeDiagramPartyCode } from '../../convex/lib/types';
import type { CodeDiagramSource, SampleCodeTab, SampleCodeUsage } from '../types';

const isSameSymbol = (first: string, second: string) => normalizeIdentifier(first) === normalizeIdentifier(second);

const readCodeLines = (code: string, [first, last]: [number, number]) =>
  code
    .split('\n')
    .slice(first - 1, last)
    .map((text, index) => ({ number: first + index, text }));

const listUsages = (source: CodeDiagramSource, messages: CodeDiagramMessage[]): SampleCodeUsage[] => {
  const stepNumbers = numberSteps(source.logic.steps);
  return messages.flatMap((message) => {
    const range = readMessageRange(message, source.language);
    if (range === undefined) return [];
    return [{ step: message.step - 1, stepNumber: stepNumbers[message.step - 1] ?? null, line: range[0] }];
  });
};

const contains = (outer: [number, number], inner: [number, number]) => outer[0] <= inner[0] && inner[1] <= outer[1];

function findWholeClass(party: CodeDiagramParty, language: string): CodeDiagramPartyCode | undefined {
  const entries = party.code ?? [];
  if (entries.length < 2) return undefined;
  return entries.find((entry) => {
    const range = readLanguageEntry(entry.lines, language);
    return (
      range !== undefined &&
      entries.every((other) => {
        const otherRange = readLanguageEntry(other.lines, language);
        return otherRange === undefined || contains(range, otherRange);
      })
    );
  });
}

function buildEntryTab(source: CodeDiagramSource, party: CodeDiagramParty, entry: CodeDiagramPartyCode) {
  const range = readLanguageEntry(entry.lines, source.language);
  if (range === undefined) return [];
  const wholeClass = findWholeClass(party, source.language);
  const isWholeClass = wholeClass === entry;
  const callers = source.diagram.messages.filter(
    (message) =>
      message.to === party.id &&
      message.calls !== undefined &&
      (isWholeClass || isSameSymbol(message.calls, entry.symbol))
  );
  const owner = wholeClass?.symbol ?? describeParty(party.identifier);
  const tab: SampleCodeTab = {
    key: `${party.id}:${entry.symbol}`,
    label: isWholeClass ? 'whole class' : entry.symbol,
    title: entry.title,
    symbol: isWholeClass ? entry.symbol : `${owner}.${entry.symbol}`,
    range,
    summary: entry.summary,
    lang: source.language,
    lines: readCodeLines(source.code, range),
    notes: readLanguageEntry(entry.notes, source.language) ?? [],
    usages: listUsages(source, callers)
  };
  return [tab];
}

export function listPartyCodeTabs(source: CodeDiagramSource, party: CodeDiagramParty): SampleCodeTab[] {
  const wholeClass = findWholeClass(party, source.language);
  const entries = (party.code ?? []).filter((entry) => entry !== wholeClass);
  return [...entries, ...(wholeClass === undefined ? [] : [wholeClass])].flatMap((entry) =>
    buildEntryTab(source, party, entry)
  );
}

const endSentence = (text: string) => (/[.?!]$/.test(text) ? text : `${text}.`);

const findParty = (source: CodeDiagramSource, partyID: string) =>
  source.diagram.parties.find((party) => party.id === partyID);

function buildCallSiteTab(source: CodeDiagramSource, message: CodeDiagramMessage): SampleCodeTab[] {
  const range = readMessageRange(message, source.language);
  const sender = findParty(source, message.from);
  const receiver = findParty(source, message.to);
  if (range === undefined || sender === undefined || receiver === undefined) return [];
  return [
    {
      key: `${message.id}:call-site`,
      label: 'call site',
      title: source.logic.steps[message.step - 1]?.title ?? message.label,
      symbol: describeParty(sender.identifier),
      range,
      summary: endSentence(`${sender.label} to ${receiver.label}: ${message.label}`),
      lang: source.language,
      lines: readCodeLines(source.code, range),
      notes: [],
      usages: listUsages(source, [message])
    }
  ];
}

export function listMessageCodeTabs(source: CodeDiagramSource, message: CodeDiagramMessage): SampleCodeTab[] {
  const receiver = findParty(source, message.to);
  const { calls } = message;
  const called = calls === undefined ? undefined : receiver?.code?.find((entry) => isSameSymbol(entry.symbol, calls));
  const calledTabs = receiver === undefined || called === undefined ? [] : buildEntryTab(source, receiver, called);
  return [...buildCallSiteTab(source, message), ...calledTabs];
}

export function describeTabLines(tab: SampleCodeTab): string {
  return describeRange(tab.range);
}
