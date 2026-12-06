import { normalizeIdentifier, readLanguageEntry } from '../../lib/codeLogicRun';
import { normalizeOutput, quoteText } from '../moduleText';
import { mentionsIdentifier } from './names';
import { codeLogicThresholds } from './thresholds';

import type { LogicMessage } from '../../lib/courseSchema';
import type { CodeLogicEvent, CodeLogicTrace } from '../../lib/types';
import type { CodeLogicSubject } from '../types';

const quote = (text: string) => quoteText(normalizeOutput(text), codeLogicThresholds.outputCharsInMessage);

export function checkPrints(subject: CodeLogicSubject, trace: CodeLogicTrace): string[] {
  return subject.version.logic.steps.flatMap((step, index) => {
    const printed = normalizeOutput(trace.stepPrints[index] ?? '');
    const promised = normalizeOutput(step.prints ?? '');
    if (printed === promised) return [];
    return [`step ${index + 1} prints ${quote(printed)}, logic says ${quote(promised)}`];
  });
}

export function checkHolds(subject: CodeLogicSubject, trace: CodeLogicTrace): string[] {
  return subject.version.logic.steps.flatMap((step, index) =>
    (step.holds ?? []).flatMap((hold, position) => {
      if (readLanguageEntry(hold.check, subject.version.language) === undefined) return [];
      const checkedHold = trace.holds.find((candidate) => candidate.step === index && candidate.position === position);
      const fact = `step ${index + 1} fact "${hold.claim}"`;
      if (checkedHold === undefined) return [`${fact} was never checked`];
      if (checkedHold.error !== undefined) return [`${fact} raises ${checkedHold.error}`];
      return checkedHold.isTrue ? [] : [`${fact} is false after the step`];
    })
  );
}

const matchesMessage = (message: LogicMessage) => (event: CodeLogicEvent) =>
  event.step === message.step - 1 &&
  event.from === message.from &&
  event.to === message.to &&
  (message.calls === undefined
    ? event.kind !== 'change'
    : event.kind === 'call' && normalizeIdentifier(event.method ?? '') === normalizeIdentifier(message.calls));

const describeExpectedCall = (message: LogicMessage) =>
  message.calls === undefined
    ? `call or return from ${message.from} to ${message.to}`
    : `call from ${message.from} to ${message.to}.${message.calls}`;

const checkDataMessage = (subject: CodeLogicSubject, trace: CodeLogicTrace, message: LogicMessage): string[] => {
  if (trace.dataParties.includes(message.to)) {
    const isChanged = trace.events.some(
      (event) => event.kind === 'change' && event.to === message.to && event.step === message.step - 1
    );
    return isChanged ? [] : [`message ${message.id}: ${message.to} does not change during step ${message.step}`];
  }
  const identifier =
    subject.version.logic.diagram?.parties.find((party) => party.id === message.from)?.identifier ?? '';
  const range = readLanguageEntry(message.lines, subject.version.language);
  const sent = range === undefined ? '' : subject.lines.slice(range[0] - 1, range[1]).join('\n');
  return mentionsIdentifier(sent, identifier) ? [] : [`message ${message.id}: its lines never read ${identifier}`];
};

export function checkArrows(subject: CodeLogicSubject, trace: CodeLogicTrace): string[] {
  const problems: string[] = [];
  let cursor = -1;
  for (const message of subject.version.logic.diagram?.messages ?? []) {
    if (trace.dataParties.includes(message.to) || trace.dataParties.includes(message.from)) {
      problems.push(...checkDataMessage(subject, trace, message));
      continue;
    }
    const matches = matchesMessage(message);
    const found = trace.events.findIndex((event, index) => index > cursor && matches(event));
    if (found !== -1) {
      cursor = found;
      continue;
    }
    problems.push(
      trace.events.some(matches)
        ? `message ${message.id} is listed after a message that happens later`
        : `message ${message.id}: no ${describeExpectedCall(message)} happens in step ${message.step}`
    );
  }
  return problems;
}

export function compareStories(traces: CodeLogicTrace[]): string[] {
  const [first, ...others] = traces;
  if (first === undefined) return [];
  return others.flatMap((other) =>
    first.stepPrints.flatMap((printed, index) =>
      normalizeOutput(printed) === normalizeOutput(other.stepPrints[index] ?? '')
        ? []
        : [`${first.language} and ${other.language} print different things in step ${index + 1}`]
    )
  );
}
