import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { traceCodeLogic } from '../../lib/codeLogicTrace';
import { secretStorageMap } from '../../lib/fixtures/secretStorageMap';
import { codeLogicCheck } from './check';
import { buildEnvelopePack, codeLogicExamples } from './examples';

import type { CodeLogic, ModulePack } from '../../lib/courseSchema';

const check = async (pack: ModulePack) =>
  codeLogicCheck.run({ pack, map: secretStorageMap, codeLogicTraces: await traceCodeLogic(pack) });

const editLogic = (edit: (logic: CodeLogic) => void): ModulePack => {
  const logic = structuredClone(codeLogicExamples.logic);
  edit(logic);
  return buildEnvelopePack(logic);
};

const listMessages = async (pack: ModulePack) => (await check(pack)).problems.map((problem) => problem.message);

const assertFails = async (pack: ModulePack, expected: RegExp[]) => {
  const checkResult = await check(pack);
  assert.equal(checkResult.pass, false);
  const messages = checkResult.problems.map((problem) => problem.message);
  for (const pattern of expected)
    assert.ok(
      messages.some((message) => pattern.test(message)),
      `no problem matches ${pattern}: ${messages.join(' | ')}`
    );
};

const TYPE_DECLARATIONS = `interface StoredRow {
  wrappedDataKey: Uint8Array;
  ciphertext: Uint8Array;
}
type Bytes = Uint8Array;

`;

const shiftLines = (entry: unknown, shift: number): unknown => {
  if (typeof entry === 'number') return entry + shift;
  if (Array.isArray(entry)) return entry.map((nestedEntry) => shiftLines(nestedEntry, shift));
  if (typeof entry === 'object' && entry !== null && 'line' in entry)
    return { ...entry, line: Number(entry.line) + shift };
  return entry;
};

const shiftTypeScriptLines = (logicPart: unknown, shift: number): void => {
  if (typeof logicPart !== 'object' || logicPart === null) return;
  for (const [key, entry] of Object.entries(logicPart)) {
    if (key === 'typescript' && Array.isArray(entry)) Reflect.set(logicPart, key, shiftLines(entry, shift));
    else shiftTypeScriptLines(entry, shift);
  }
};

const editMessage = (logic: CodeLogic, id: string) => {
  const message = logic.diagram?.messages.find((candidate) => candidate.id === id);
  if (message === undefined) throw new Error(`the fixture has no message ${id}`);
  return message;
};

describe('the code logic check', () => {
  it('only reads a sample that is not marked runnable, so library code it cannot run still passes', async () => {
    const pack = structuredClone(buildEnvelopePack(codeLogicExamples.logic));
    for (const section of pack.sections)
      for (const block of section.blocks) {
        if (block.type !== 'code') continue;
        block.code = `import production_kms\n${block.code.split('\n').slice(1).join('\n')}`;
        delete block.runnable;
        delete block.expectedOutput;
        for (const variant of block.variants ?? []) {
          delete variant.runnable;
          delete variant.expectedOutput;
        }
      }
    const checkResult = await check(pack);
    assert.deepEqual(checkResult.problems, []);
  });

  it('passes the envelope sample whose python and typescript runs match every step, fact and arrow', async () => {
    const checkResult = await check(buildEnvelopePack(codeLogicExamples.logic));
    assert.deepEqual(checkResult.problems, []);
    assert.equal(checkResult.pass, true);
    assert.equal(checkResult.fixNote, '');
  });

  it('passes a typescript sample that starts with an interface and a type alias in a step that is not skippable', async () => {
    const logic = structuredClone(codeLogicExamples.logic);
    shiftTypeScriptLines(logic, TYPE_DECLARATIONS.split('\n').length - 1);
    logic.steps[0].lines.typescript = [[1, 28]];
    delete logic.steps[0].skippable;
    const pack = buildEnvelopePack(logic, TYPE_DECLARATIONS + codeLogicExamples.typescriptSample);
    const traces = await traceCodeLogic(pack);
    const typescriptTrace = traces.find((trace) => trace.language === 'typescript');
    assert.deepEqual(typescriptTrace?.statements.slice(0, 2), [
      { start: 1, end: 4, isDefinition: true },
      { start: 5, end: 5, isDefinition: true }
    ]);
    const checkResult = await codeLogicCheck.run({ pack, map: secretStorageMap, codeLogicTraces: traces });
    assert.deepEqual(checkResult.problems, []);
    assert.equal(checkResult.pass, true);
  });

  it('fails a step whose prints differ from what the step really printed', async () => {
    const pack = editLogic((logic) => {
      logic.steps[3].prints = 'u2 -> sk_live_aa11';
    });
    await assertFails(pack, [
      /^code block 1 python: step 4 prints "u2 -> sk_live_bb22", logic says "u2 -> sk_live_aa11"$/,
      /^code block 1 typescript: step 4 prints "u2 -> sk_live_bb22", logic says "u2 -> sk_live_aa11"$/
    ]);
  });

  it('fails a code line that belongs to no step', async () => {
    const pack = editLogic((logic) => {
      logic.steps[2].lines.python = [[33, 37]];
    });
    assert.deepEqual(await listMessages(pack), ['code block 1 python: line 38 belongs to no step']);
  });

  it('fails two steps that claim the same lines', async () => {
    const pack = editLogic((logic) => {
      logic.steps[3].lines.python = [[37, 42]];
    });
    await assertFails(pack, [/^code block 1 python: lines 37-38 belong to both step 3 and step 4$/]);
  });

  it('fails a step that starts inside a top-level statement, where no marker can go', async () => {
    const pack = editLogic((logic) => {
      delete logic.diagram;
      logic.steps[2].lines.typescript = [[43, 46]];
      logic.steps[3].lines.typescript = [[47, 52]];
    });
    await assertFails(pack, [
      /^code block 1 typescript: step 4 starts at line 47, inside the statement on lines 45-48$/
    ]);
  });

  it('fails steps listed out of run order', async () => {
    const pack = editLogic((logic) => {
      delete logic.diagram;
      logic.steps = [logic.steps[0], logic.steps[1], logic.steps[2], logic.steps[4], logic.steps[3], logic.steps[5]];
    });
    await assertFails(pack, [/^code block 1 python: step 5 runs before step 4$/]);
  });

  it('fails a name that does not appear in the code', async () => {
    const pack = editLogic((logic) => {
      logic.names[0].identifier = 'ToyHSM';
    });
    await assertFails(pack, [
      /^code block 1 python: ToyHSM does not appear in the code$/,
      /^code block 1 typescript: ToyHSM does not appear in the code$/
    ]);
  });

  it('fails a fact whose assertion is false right after its step', async () => {
    const pack = editLogic((logic) => {
      logic.steps[4].holds = [
        {
          claim: 'The key service was asked 5 times',
          check: { python: 'kms.calls == 5', typescript: 'kms.calls === 5' }
        }
      ];
    });
    await assertFails(pack, [
      /^code block 1 python: step 5 fact "The key service was asked 5 times" is false after the step$/,
      /^code block 1 typescript: step 5 fact "The key service was asked 5 times" is false after the step$/
    ]);
  });

  it('fails an arrow that claims a call the code never makes', async () => {
    const pack = editLogic((logic) => {
      editMessage(logic, 'unlock-u2').calls = 'rotate';
    });
    await assertFails(pack, [
      /^code block 1 python: message unlock-u2: no call from app to key\.rotate happens in step 4$/,
      /^code block 1 typescript: message unlock-u2: no call from app to key\.rotate happens in step 4$/
    ]);
  });

  it('fails an arrow into a data object that does not change during its step', async () => {
    const pack = editLogic((logic) => {
      const message = editMessage(logic, 'store-row');
      message.step = 4;
      message.lines = { python: [41, 41], typescript: [51, 51] };
    });
    await assertFails(pack, [/^code block 1 python: message store-row: database does not change during step 4$/]);
  });

  it('fails an arrow whose calls names no code symbol of the target party', async () => {
    const pack = editLogic((logic) => {
      editMessage(logic, 'unlock-u2').calls = 'unwrap';
    });
    await assertFails(pack, [
      /^code block 1: message unlock-u2 calls unwrap, which is not a code symbol of party key$/
    ]);
  });

  it('fails a party code symbol that is not defined inside its lines', async () => {
    const pack = editLogic((logic) => {
      const decrypt = logic.diagram?.parties[0].code?.find((entry) => entry.symbol === 'decrypt');
      if (decrypt !== undefined) decrypt.lines.python = [22, 25];
    });
    await assertFails(pack, [/^code block 1 python: decrypt is not defined in lines 22-25$/]);
  });

  it('fails when the python and typescript versions tell different stories', async () => {
    const typescriptSample = codeLogicExamples.typescriptSample.replace("console.log('u2 ->'", "console.log('u2 =>'");
    const pack = buildEnvelopePack(codeLogicExamples.logic, typescriptSample);
    await assertFails(pack, [
      /^code block 1: python and typescript print different things in step 4$/,
      /^code block 1 typescript: step 4 prints "u2 => sk_live_bb22", logic says "u2 -> sk_live_bb22"$/
    ]);
  });

  it('fails a long code sample that has no logic', async () => {
    await assertFails(buildEnvelopePack(undefined), [/^a 61-line code sample needs logic/]);
  });

  it('fails logic whose steps were never run', async () => {
    const pack = buildEnvelopePack(codeLogicExamples.logic);
    const checkResult = await codeLogicCheck.run({ pack, map: secretStorageMap });
    assert.equal(checkResult.pass, false);
    assert.match(checkResult.fixNote, /code block 1 python: was not run, so its steps are unproven/);
  });
});
