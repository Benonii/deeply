import { normalizeIdentifier, REPORT_MARKER, STEP_MARKER } from './codeLogicRun';

import type { CodeLogicPlan, CodeLogicPlanParty, JavaScriptDeclaration } from './types';
import type { JavaScriptStatement, JavaScriptSyntax } from './types';

const RECORDER = '__deeplyLogic';

const RECORDER_SOURCE = `const ${RECORDER} = ((topLevelParty) => {
  const events = [];
  const holds = [];
  const data = new Map();
  const callers = [topLevelParty];
  let step = null;
  let failure;
  let before = new Map();
  const describe = (thrown) => (thrown instanceof Error ? thrown.name + ': ' + thrown.message : 'Uncaught ' + String(thrown));
  const encode = (value) => JSON.stringify(value, (key, entry) => {
    if (ArrayBuffer.isView(entry)) return Array.from(entry);
    if (entry instanceof Map || entry instanceof Set) return Array.from(entry);
    return typeof entry === 'bigint' ? String(entry) : entry;
  });
  const plainPrototypes = [Object.prototype, Array.prototype, Map.prototype, Set.prototype, null];
  const isData = (value) => typeof value === 'object' && value !== null &&
    plainPrototypes.includes(Object.getPrototypeOf(value)) &&
    Object.values(value).every((entry) => typeof entry !== 'function');
  const snapshot = () => new Map(Array.from(data, ([party, value]) => [party, encode(value)]));
  const wrapMethod = (target, method, name, party) => function (...callArguments) {
    const caller = callers[callers.length - 1];
    const callStep = step;
    const isCrossing = caller !== party;
    if (isCrossing) events.push({ step: callStep, kind: 'call', from: caller, to: party, method: name });
    callers.push(party);
    const leave = () => {
      callers.splice(callers.lastIndexOf(party), 1);
      if (isCrossing) events.push({ step: callStep, kind: 'return', from: party, to: caller, method: name });
    };
    let result;
    try {
      result = method.apply(target === undefined ? this : target, callArguments);
    } catch (thrown) {
      leave();
      throw thrown;
    }
    if (result instanceof Promise) return result.finally(leave);
    leave();
    return result;
  };
  const watch = (value, party) => {
    if (isData(value)) {
      data.set(party, value);
      return value;
    }
    if ((typeof value !== 'object' && typeof value !== 'function') || value === null) return value;
    return new Proxy(value, {
      get: (target, key) => {
        const property = Reflect.get(target, key, target);
        if (typeof property !== 'function' || key === 'constructor') return property;
        return wrapMethod(target, property, String(key), party);
      }
    });
  };
  return {
    watch,
    watchFunction: (functionValue, party) => wrapMethod(undefined, functionValue, functionValue.name, party),
    watchClass: (classValue, party) => new Proxy(classValue, {
      construct: (target, constructArguments, newTarget) => watch(Reflect.construct(target, constructArguments, newTarget), party)
    }),
    enter: (nextStep) => {
      step = nextStep;
      before = snapshot();
      console.log(${JSON.stringify(STEP_MARKER)} + String(nextStep));
    },
    leave: (finishedStep, checks) => {
      for (const [party, encoded] of snapshot())
        if (before.get(party) !== encoded) events.push({ step: finishedStep, kind: 'change', from: null, to: party, method: null });
      for (const [position, check] of checks) {
        try {
          holds.push({ step: finishedStep, position, isTrue: Boolean(check()) });
        } catch (thrown) {
          holds.push({ step: finishedStep, position, isTrue: false, error: describe(thrown) });
        }
      }
    },
    fail: (thrown) => {
      failure = describe(thrown);
    },
    report: () => console.log(${JSON.stringify(REPORT_MARKER)} + JSON.stringify({
      events, holds, dataParties: Array.from(data.keys()), ...(failure === undefined ? {} : { error: failure })
    }))
  };
})`;

interface Insertion {
  offset: number;
  text: string;
}

const findStep = (plan: CodeLogicPlan, line: number): number | null => {
  const index = plan.steps.findIndex((step) => step.lines.some(([first, last]) => first <= line && line <= last));
  return index === -1 ? null : index;
};

const groupStatements = (plan: CodeLogicPlan, statements: JavaScriptStatement[]) => {
  const groups: { step: number | null; startOffset: number }[] = [];
  for (const statement of statements) {
    const previous = groups.at(-1);
    const step = findStep(plan, statement.start) ?? previous?.step ?? null;
    if (previous === undefined || previous.step !== step) groups.push({ step, startOffset: statement.startOffset });
  }
  return groups;
};

const writeLeave = (plan: CodeLogicPlan, step: number | null, isLastGroupOfStep: boolean): string => {
  if (step === null) return '';
  const checks = isLastGroupOfStep ? plan.steps[step].holds : [];
  const closures = checks.map((hold) => `[${hold.position}, () => (${hold.check})]`).join(', ');
  return `${RECORDER}.leave(${step}, [${closures}]);`;
};

const listStepInsertions = (plan: CodeLogicPlan, statements: JavaScriptStatement[]): Insertion[] => {
  const groups = groupStatements(plan, statements);
  const isLastGroupOfStep = (index: number) =>
    groups.slice(index + 1).every((later) => later.step !== groups[index].step);
  const insertions = groups.map((group, index) => ({
    offset: group.startOffset,
    text: `${index === 0 ? '' : writeLeave(plan, groups[index - 1].step, isLastGroupOfStep(index - 1))}${RECORDER}.enter(${group.step});`
  }));
  const last = groups.length - 1;
  const closing = last === -1 ? '' : writeLeave(plan, groups[last].step, true);
  insertions.push({
    offset: plan.code.length,
    text: `\n${closing}\n} catch (thrown) { ${RECORDER}.fail(thrown); }\n${RECORDER}.report();\n`
  });
  return insertions;
};

const listWatchInsertions = (party: CodeLogicPlanParty, declarations: JavaScriptDeclaration[]): Insertion[] => {
  const wanted = normalizeIdentifier(party.identifier);
  const declaration = declarations.find(
    (candidate) => candidate.kind !== 'method' && normalizeIdentifier(candidate.name) === wanted
  );
  const partyText = JSON.stringify(party.id);
  if (declaration?.kind === 'class')
    return [
      {
        offset: declaration.endOffset,
        text: ` ${declaration.name} = ${RECORDER}.watchClass(${declaration.name}, ${partyText});`
      }
    ];
  if (declaration?.kind === 'function')
    return [
      {
        offset: declaration.endOffset,
        text: ` ${declaration.name} = ${RECORDER}.watchFunction(${declaration.name}, ${partyText});`
      }
    ];
  if (declaration?.initializer === undefined) return [];
  return [
    { offset: declaration.initializer.startOffset, text: `${RECORDER}.watch((` },
    { offset: declaration.initializer.endOffset, text: `), ${partyText})` }
  ];
};

export function buildJavaScriptTracer(plan: CodeLogicPlan, syntax: JavaScriptSyntax): string {
  const topLevelParty = plan.parties.find((party) => party.isTopLevel)?.id ?? null;
  const insertions = [
    { offset: 0, text: `${RECORDER_SOURCE.replace(/\n\s*/g, ' ')}(${JSON.stringify(topLevelParty)}); try { ` },
    ...plan.parties
      .filter((party) => !party.isTopLevel)
      .flatMap((party) => listWatchInsertions(party, syntax.declarations)),
    ...listStepInsertions(plan, syntax.statements)
  ].sort((left, right) => left.offset - right.offset);
  let instrumented = '';
  let cursor = 0;
  for (const insertion of insertions) {
    instrumented += plan.code.slice(cursor, insertion.offset) + insertion.text;
    cursor = insertion.offset;
  }
  return instrumented + plan.code.slice(cursor);
}
