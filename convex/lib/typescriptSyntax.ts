'use node';

import { createVirtualFileSystem } from 'typescript/unstable/fs';
import { isArrowFunction, isClassDeclaration, isClassExpression } from 'typescript/unstable/ast/is';
import { isFunctionDeclaration, isFunctionExpression, isIdentifier } from 'typescript/unstable/ast/is';
import { isImportDeclaration, isInterfaceDeclaration, isMethodDeclaration } from 'typescript/unstable/ast/is';
import { isPrivateIdentifier, isTypeAliasDeclaration, isVariableStatement } from 'typescript/unstable/ast/is';
import { API } from 'typescript/unstable/sync';

import type { Node, SourceFile, Statement } from 'typescript/unstable/ast';
import type { TypeScriptDeclaration, TypeScriptStatement, TypeScriptSyntax } from './types';

const SAMPLE_DIRECTORY = '/sample';

const DEFINITION_KINDS = [
  isClassDeclaration,
  isFunctionDeclaration,
  isImportDeclaration,
  isInterfaceDeclaration,
  isTypeAliasDeclaration
];

const isFunctionValue = (node: Node | undefined) =>
  node !== undefined && (isArrowFunction(node) || isFunctionExpression(node) || isClassExpression(node));

const isDefinitionStatement = (statement: Statement): boolean => {
  if (isVariableStatement(statement))
    return statement.declarationList.declarations.every((declaration) => isFunctionValue(declaration.initializer));
  return DEFINITION_KINDS.some((isKind) => isKind(statement));
};

const describeLines = (sourceFile: SourceFile, node: Node) => ({
  start: sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1,
  end: sourceFile.getLineAndCharacterOfPosition(node.end).line + 1,
  endOffset: node.end
});

const listClassDeclarations = (sourceFile: SourceFile, statement: Statement): TypeScriptDeclaration[] => {
  if (!isClassDeclaration(statement) || statement.name === undefined) return [];
  const className = statement.name.text;
  const methods = statement.members.flatMap((member): TypeScriptDeclaration[] => {
    if (!isMethodDeclaration(member)) return [];
    if (!isIdentifier(member.name) && !isPrivateIdentifier(member.name)) return [];
    const name = member.name.text;
    return [{ kind: 'method', name, qualifiedName: `${className}.${name}`, ...describeLines(sourceFile, member) }];
  });
  const lines = describeLines(sourceFile, statement);
  return [{ kind: 'class', name: className, qualifiedName: className, ...lines }, ...methods];
};

const listDeclarations = (sourceFile: SourceFile, statement: Statement): TypeScriptDeclaration[] => {
  if (isFunctionDeclaration(statement) && statement.name !== undefined) {
    const name = statement.name.text;
    return [{ kind: 'function', name, qualifiedName: name, ...describeLines(sourceFile, statement) }];
  }
  if (!isVariableStatement(statement)) return listClassDeclarations(sourceFile, statement);
  return statement.declarationList.declarations.flatMap((declaration): TypeScriptDeclaration[] => {
    if (!isIdentifier(declaration.name)) return [];
    const { initializer } = declaration;
    const name = declaration.name.text;
    return [
      {
        kind: 'variable',
        name,
        qualifiedName: name,
        ...describeLines(sourceFile, statement),
        ...(initializer === undefined
          ? {}
          : { initializer: { startOffset: initializer.getStart(sourceFile), endOffset: initializer.end } })
      }
    ];
  });
};

const describeStatement = (sourceFile: SourceFile, statement: Statement): TypeScriptStatement => {
  const { start, end } = describeLines(sourceFile, statement);
  return { start, end, isDefinition: isDefinitionStatement(statement), startOffset: statement.getStart(sourceFile) };
};

export function parseTypeScript(code: string, language: 'javascript' | 'typescript'): TypeScriptSyntax {
  const fileName = `${SAMPLE_DIRECTORY}/sample.${language === 'typescript' ? 'ts' : 'js'}`;
  const configuration = { files: [fileName], compilerOptions: { allowJs: true, noLib: true } };
  const fileSystem = createVirtualFileSystem({
    [`${SAMPLE_DIRECTORY}/tsconfig.json`]: JSON.stringify(configuration),
    [fileName]: code
  });
  const api = new API({ cwd: SAMPLE_DIRECTORY, fs: fileSystem });
  try {
    const snapshot = api.updateSnapshot({ openProjects: [`${SAMPLE_DIRECTORY}/tsconfig.json`] });
    const program = snapshot.getProjects()[0].program;
    const syntaxError = program.getSyntacticDiagnostics(fileName)[0];
    if (syntaxError !== undefined) throw new SyntaxError(syntaxError.text);
    const sourceFile = program.getSourceFile(fileName);
    if (sourceFile === undefined) throw new Error('the TypeScript compiler did not read the sample');
    return {
      statements: sourceFile.statements.map((statement) => describeStatement(sourceFile, statement)),
      declarations: sourceFile.statements.flatMap((statement) => listDeclarations(sourceFile, statement))
    };
  } finally {
    api.close();
  }
}
