import { parse } from 'acorn';

import { stripTypeScript } from './typescriptRuntime';

import type { AnonymousClassDeclaration, AnonymousFunctionDeclaration, Declaration } from 'acorn';
import type { ClassDeclaration, ModuleDeclaration, Node, Statement } from 'acorn';
import type { JavaScriptDeclaration, JavaScriptStatement, JavaScriptSyntax } from './types';

type TopLevelStatement = Statement | ModuleDeclaration;

type DeclarationNode = TopLevelStatement | Declaration | AnonymousClassDeclaration | AnonymousFunctionDeclaration;

const FUNCTION_VALUE_TYPES = ['ArrowFunctionExpression', 'FunctionExpression', 'ClassExpression'];

const DEFINITION_TYPES = ['ClassDeclaration', 'FunctionDeclaration', 'ImportDeclaration'];

const readDeclaration = (statement: TopLevelStatement): DeclarationNode => {
  if (statement.type === 'ExportNamedDeclaration') return statement.declaration ?? statement;
  if (statement.type !== 'ExportDefaultDeclaration') return statement;
  const { declaration } = statement;
  return declaration.type === 'FunctionDeclaration' || declaration.type === 'ClassDeclaration'
    ? declaration
    : statement;
};

const isDefinitionStatement = (statement: TopLevelStatement): boolean => {
  const declaration = readDeclaration(statement);
  if (declaration.type === 'VariableDeclaration')
    return declaration.declarations.every(
      (declarator) => declarator.init != null && FUNCTION_VALUE_TYPES.includes(declarator.init.type)
    );
  return DEFINITION_TYPES.includes(declaration.type);
};

const describeLines = (node: Node) => ({
  start: node.loc?.start.line ?? 0,
  end: node.loc?.end.line ?? 0,
  endOffset: node.end
});

const listClassDeclarations = (
  statement: TopLevelStatement,
  node: ClassDeclaration | AnonymousClassDeclaration
): JavaScriptDeclaration[] => {
  if (node.id == null) return [];
  const className = node.id.name;
  const methods = node.body.body.flatMap((member): JavaScriptDeclaration[] => {
    if (member.type !== 'MethodDefinition' || member.kind !== 'method' || member.computed) return [];
    if (member.key.type !== 'Identifier' && member.key.type !== 'PrivateIdentifier') return [];
    const name = member.key.name;
    return [{ kind: 'method', name, qualifiedName: `${className}.${name}`, ...describeLines(member) }];
  });
  return [{ kind: 'class', name: className, qualifiedName: className, ...describeLines(statement) }, ...methods];
};

const listDeclarations = (statement: TopLevelStatement): JavaScriptDeclaration[] => {
  const declaration = readDeclaration(statement);
  if (declaration.type === 'ClassDeclaration') return listClassDeclarations(statement, declaration);
  if (declaration.type === 'FunctionDeclaration') {
    if (declaration.id == null) return [];
    const name = declaration.id.name;
    return [{ kind: 'function', name, qualifiedName: name, ...describeLines(statement) }];
  }
  if (declaration.type !== 'VariableDeclaration') return [];
  return declaration.declarations.flatMap((declarator): JavaScriptDeclaration[] => {
    if (declarator.id.type !== 'Identifier') return [];
    const { init } = declarator;
    const name = declarator.id.name;
    return [
      {
        kind: 'variable',
        name,
        qualifiedName: name,
        ...describeLines(statement),
        ...(init == null ? {} : { initializer: { startOffset: init.start, endOffset: init.end } })
      }
    ];
  });
};

const describeStatement = (statement: TopLevelStatement): JavaScriptStatement => {
  const { start, end } = describeLines(statement);
  return { start, end, isDefinition: isDefinitionStatement(statement), startOffset: statement.start };
};

const listLineOffsets = (lines: string[]) => {
  const offsets: number[] = [];
  let offset = 0;
  for (const line of lines) {
    offsets.push(offset);
    offset += line.length + 1;
  }
  return offsets;
};

const startsDeclaration = (line: string) => /^[A-Za-z_$@]/.test(line);

const listTypeOnlyStatements = (
  code: string,
  javascript: string,
  statements: JavaScriptStatement[]
): JavaScriptStatement[] => {
  const originalLines = code.split('\n');
  const javascriptLines = javascript.split('\n');
  if (originalLines.length !== javascriptLines.length)
    throw new Error('stripping the TypeScript types changed the line count');
  const lineOffsets = listLineOffsets(javascriptLines);
  const isInsideStatement = (line: number) =>
    statements.some((statement) => statement.start <= line && line <= statement.end);
  const typeOnlyStatements: JavaScriptStatement[] = [];
  let previousLineIsTypeOnly = false;
  originalLines.forEach((text, index) => {
    const line = index + 1;
    const isTypeOnly = text.trim().length > 0 && javascriptLines[index].trim().length === 0 && !isInsideStatement(line);
    const current = typeOnlyStatements.at(-1);
    if (isTypeOnly && previousLineIsTypeOnly && current !== undefined && !startsDeclaration(text)) current.end = line;
    else if (isTypeOnly)
      typeOnlyStatements.push({ start: line, end: line, isDefinition: true, startOffset: lineOffsets[index] });
    previousLineIsTypeOnly = isTypeOnly;
  });
  return typeOnlyStatements;
};

export function readJavaScriptSyntax(code: string, language: 'javascript' | 'typescript') {
  const javascript = language === 'typescript' ? stripTypeScript(code) : code;
  const program = parse(javascript, { ecmaVersion: 'latest', sourceType: 'module', locations: true });
  const statements = program.body.map(describeStatement);
  const typeOnlyStatements = language === 'typescript' ? listTypeOnlyStatements(code, javascript, statements) : [];
  const syntax: JavaScriptSyntax = {
    statements: [...statements, ...typeOnlyStatements].sort((left, right) => left.startOffset - right.startOffset),
    declarations: program.body.flatMap(listDeclarations)
  };
  return { javascript, syntax };
}
