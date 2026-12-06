import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readJavaScriptSyntax } from './javascriptSyntax';

const TYPESCRIPT_SAMPLE = `import type { Buffer } from 'node:buffer';
interface Shape {
  area(): number;
}
type Pair<T> =
  | [T, T]
  | null;
abstract class Square {
  abstract describe(): string;
  constructor(private readonly side: number) {}
  area(): number {
    return this.side * (this.side as number);
  }
}
function twice(value: string): string;
function twice(value: string | number) {
  return [value, value] as Pair<
    typeof value
  >;
}
export const half = <T,>(value: T): T => value!;
const total: number = 2;
console.log(total);`;

describe('reading javascript syntax from a typescript sample', () => {
  it('keeps every line of the sample on the same line after stripping the types', () => {
    const { javascript } = readJavaScriptSyntax(TYPESCRIPT_SAMPLE, 'typescript');
    const originalLines = TYPESCRIPT_SAMPLE.split('\n');
    const javascriptLines = javascript.split('\n');
    assert.equal(javascriptLines.length, originalLines.length);
    for (const line of [11, 12, 16, 21, 22, 23])
      assert.equal(javascriptLines[line - 1].trim().split(/\W/)[0], originalLines[line - 1].trim().split(/\W/)[0]);
  });

  it('lists type-only declarations as definition statements on their own lines', () => {
    const { syntax } = readJavaScriptSyntax(TYPESCRIPT_SAMPLE, 'typescript');
    const statements = syntax.statements.map(({ start, end, isDefinition }) => ({ start, end, isDefinition }));
    assert.deepEqual(statements, [
      { start: 1, end: 1, isDefinition: true },
      { start: 2, end: 4, isDefinition: true },
      { start: 5, end: 7, isDefinition: true },
      { start: 8, end: 14, isDefinition: true },
      { start: 15, end: 15, isDefinition: true },
      { start: 16, end: 20, isDefinition: true },
      { start: 21, end: 21, isDefinition: true },
      { start: 22, end: 22, isDefinition: false },
      { start: 23, end: 23, isDefinition: false }
    ]);
  });

  it('points every statement offset at its line in the stripped javascript', () => {
    const { javascript, syntax } = readJavaScriptSyntax(TYPESCRIPT_SAMPLE, 'typescript');
    for (const statement of syntax.statements)
      assert.equal(javascript.slice(0, statement.startOffset).split('\n').length, statement.start);
  });

  it('lists classes, methods, functions and variables with offsets into the stripped javascript', () => {
    const { javascript, syntax } = readJavaScriptSyntax(TYPESCRIPT_SAMPLE, 'typescript');
    const declarations = syntax.declarations.map(({ kind, qualifiedName, start, end }) => ({
      kind,
      qualifiedName,
      start,
      end
    }));
    assert.deepEqual(declarations, [
      { kind: 'class', qualifiedName: 'Square', start: 8, end: 14 },
      { kind: 'method', qualifiedName: 'Square.area', start: 11, end: 13 },
      { kind: 'function', qualifiedName: 'twice', start: 16, end: 20 },
      { kind: 'variable', qualifiedName: 'half', start: 21, end: 21 },
      { kind: 'variable', qualifiedName: 'total', start: 22, end: 22 }
    ]);
    const square = syntax.declarations.find((declaration) => declaration.name === 'Square');
    assert.equal(javascript.slice(0, square?.endOffset).at(-1), '}');
    const total = syntax.declarations.find((declaration) => declaration.name === 'total');
    assert.equal(javascript.slice(total?.initializer?.startOffset, total?.initializer?.endOffset), '2');
  });

  it('adds no type-only statements to a javascript sample', () => {
    const { javascript, syntax } = readJavaScriptSyntax('const value = 1;\n\nconsole.log(value);', 'javascript');
    assert.equal(javascript, 'const value = 1;\n\nconsole.log(value);');
    assert.deepEqual(
      syntax.statements.map(({ start, isDefinition }) => ({ start, isDefinition })),
      [
        { start: 1, isDefinition: false },
        { start: 3, isDefinition: false }
      ]
    );
  });

  it('throws a syntax error for code that does not parse', () => {
    assert.throws(() => readJavaScriptSyntax('const = 1;', 'javascript'), SyntaxError);
  });
});
