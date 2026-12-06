import { normalizeIdentifier, readLanguageEntry } from '../../lib/codeLogicRun';
import { TOP_LEVEL_PARTY } from '../../lib/courseSchema';
import { describeRange, isRangeInside, listStepRanges } from './lines';

import type { CodeLogic } from '../../lib/courseSchema';
import type { CodeLogicDefinition } from '../../lib/types';
import type { CodeLogicSubject } from '../types';

const CODE_WORD = /[A-Za-z_$][\w$]*/g;

const listParties = (logic: CodeLogic) => logic.diagram?.parties ?? [];

const listMessages = (logic: CodeLogic) => logic.diagram?.messages ?? [];

export function mentionsIdentifier(code: string, identifier: string): boolean {
  const words = new Set([...code.matchAll(CODE_WORD)].map((match) => normalizeIdentifier(match[0])));
  return identifier.split('.').every((part) => words.has(normalizeIdentifier(part)));
}

export function checkLanguageEntries({ version }: CodeLogicSubject): string[] {
  const { language, logic } = version;
  const isMissing = (entries: Record<string, unknown> | undefined) =>
    readLanguageEntry(entries, language) === undefined;
  return [
    ...logic.steps.flatMap((step, index) => [
      ...(isMissing(step.lines) ? [`step ${index + 1} has no ${language} lines`] : []),
      ...(step.holds ?? [])
        .filter((hold) => isMissing(hold.check))
        .map((hold) => `step ${index + 1} fact "${hold.claim}" has no ${language} check`)
    ]),
    ...listParties(logic).flatMap((party) =>
      (party.code ?? [])
        .filter((entry) => isMissing(entry.lines))
        .map((entry) => `party ${party.id} code ${entry.symbol} has no ${language} lines`)
    ),
    ...listMessages(logic)
      .filter((message) => isMissing(message.lines))
      .map((message) => `message ${message.id} has no ${language} lines`)
  ];
}

export function checkNames({ version }: CodeLogicSubject): string[] {
  const identifiers = [
    ...version.logic.names.map((name) => name.identifier),
    ...listParties(version.logic)
      .map((party) => party.identifier)
      .filter((identifier) => identifier !== TOP_LEVEL_PARTY)
  ];
  return [...new Set(identifiers)]
    .filter((identifier) => !mentionsIdentifier(version.code, identifier))
    .map((identifier) => `${identifier} does not appear in the code`);
}

const isDefinedInside = (definitions: CodeLogicDefinition[], symbol: string, [first, last]: [number, number]) =>
  definitions.some(
    (definition) =>
      [definition.name, definition.qualifiedName].some(
        (name) => normalizeIdentifier(name) === normalizeIdentifier(symbol)
      ) &&
      first <= definition.start &&
      definition.end <= last
  );

export function checkPartyCode(subject: CodeLogicSubject, definitions: CodeLogicDefinition[]): string[] {
  const { language, logic } = subject.version;
  return listParties(logic).flatMap((party) =>
    (party.code ?? []).flatMap((entry) => {
      const range = readLanguageEntry(entry.lines, language);
      if (range === undefined) return [];
      const name = `party ${party.id} code ${entry.symbol}`;
      if (!isRangeInside(range, subject.lines.length))
        return [`${name} claims ${describeRange(range)} of a ${subject.lines.length}-line sample`];
      const notesOutside = (readLanguageEntry(entry.notes, language) ?? [])
        .filter((note) => note.line < range[0] || note.line > range[1])
        .map((note) => `${name} has a note on line ${note.line}, outside ${describeRange(range)}`);
      const isDefined = isDefinedInside(definitions, entry.symbol, range);
      return [...notesOutside, ...(isDefined ? [] : [`${entry.symbol} is not defined in ${describeRange(range)}`])];
    })
  );
}

export function checkMessageLines(subject: CodeLogicSubject): string[] {
  const ranges = listStepRanges(subject);
  return listMessages(subject.version.logic).flatMap((message) => {
    const range = readLanguageEntry(message.lines, subject.version.language);
    if (range === undefined) return [];
    const isInsideStep = ranges.some(
      (owner) => owner.step === message.step - 1 && owner.range[0] <= range[0] && range[1] <= owner.range[1]
    );
    return isInsideStep
      ? []
      : [`message ${message.id} points at ${describeRange(range)}, outside step ${message.step}`];
  });
}

export function checkDiagram(logic: CodeLogic): string[] {
  const parties = new Map(listParties(logic).map((party) => [party.id, party]));
  return listMessages(logic).flatMap((message) => {
    const unknown = [message.from, message.to].filter((id) => !parties.has(id));
    if (unknown.length > 0)
      return unknown.map((id) => `message ${message.id} names party ${id}, which is not in the diagram`);
    const problems =
      message.step > logic.steps.length
        ? [`message ${message.id} belongs to step ${message.step}, which does not exist`]
        : [];
    const { calls } = message;
    if (calls === undefined) return problems;
    const symbols = (parties.get(message.to)?.code ?? []).map((entry) => normalizeIdentifier(entry.symbol));
    if (symbols.includes(normalizeIdentifier(calls))) return problems;
    return [...problems, `message ${message.id} calls ${calls}, which is not a code symbol of party ${message.to}`];
  });
}
