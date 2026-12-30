import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SyntaxKind } from 'typescript/unstable/ast';
import type { BindingPattern, Node, SourceFile } from 'typescript/unstable/ast';
import { API } from 'typescript/unstable/sync';
import type { Checker, Program, Type } from 'typescript/unstable/sync';
import { findNameProblem } from '../convex/lib/readableNames.ts';

export interface NameProblem {
  file: string;
  line: number;
  column: number;
  name: string;
  problem: string;
}

export interface CheckNamesOptions {
  root: string;
  projects: string[];
  directories: string[];
  excludedPaths: string[];
  exceptions: Record<string, string[]>;
}

const SOURCE_EXTENSIONS = /\.(ts|tsx|mts|cts|js|mjs|cjs|jsx)$/;

export const EXCLUDED_PATHS = [
  'evals/reports',
  'convex/_generated',
  'convex/betterAuth/_generated',
  'convex/lib/retiredCourses/index',
  'src/farm.d.ts',
  'src/lib/api.generated.ts',
  'scripts/checkNames.fixtures',
  'convex/lib/readableNames.ts'
];

const STORED_COURSE_FIELDS: Record<string, string[]> = {
  'convex/generate/fake.ts': ['q'],
  'convex/chat/diagramLayout.ts': ['col'],
  'convex/checks/diagramLayout/check.test.ts': ['col'],
  'convex/courseRemoval.test.ts': ['n'],
  'convex/generate/quizRepeatNotes.test.ts': ['n'],
  'convex/edits/editRows.test.ts': ['q'],
  'convex/lib/courseSchema.test.ts': ['n', 'q'],
  'convex/chat/diagramSizes.ts': ['w', 'h'],
  'convex/lib/types.ts': ['n', 'w', 'h', 'col'],
  'convex/mcp/researchTools.ts': ['n'],
  'convex/subCourses.test.ts': ['n'],
  'scripts/types.ts': ['n'],
  'src/chat/subCourseProposal.test.ts': ['n'],
  'src/create/index.tsx': ['n'],
  'src/engine/kit.tsx': ['n'],
  'src/engine/lesson.ts': ['n'],
  'src/engine/lessonIndex.test.ts': ['n'],
  'src/engine/lessonIndex.ts': ['n'],
  'convex/lib/flowLayout.ts': ['col'],
  'src/platform/model.ts': ['n'],
  'src/types.ts': ['w', 'h']
};

const CONVEX_FUNCTION_SHAPES: Record<string, string[]> = {
  'convex/checks/actions.ts': ['data'],
  'convex/checks/types.ts': ['results'],
  'convex/finder/cache.ts': ['data'],
  'convex/finder/picks.ts': ['data'],
  'convex/finder/types.ts': ['data'],
  'convex/lib/quizReview.ts': ['items'],
  'convex/lib/types.ts': ['items'],
  'convex/player/types.ts': ['result']
};

const AI_SDK_MESSAGE_PARTS: Record<string, string[]> = {
  'src/mobile/chat/replyReducer.test.ts': ['data', 'output'],
  'src/mobile/types.ts': ['output'],
  'convex/chat/context.test.ts': ['data'],
  'convex/chat/courseEditRetries.test.ts': ['output'],
  'convex/chat/diagram.test.ts': ['output'],
  'convex/chat/table.test.ts': ['output'],
  'convex/chat/explainBackTurn.ts': ['output'],
  'convex/explainBacks.ts': ['output'],
  'convex/lib/chatHistory.ts': ['data', 'output'],
  'convex/lib/chats.test.ts': ['data', 'output'],
  'src/chat/UserMessage.tsx': ['data'],
  'convex/lib/quizReview.ts': ['output'],
  'convex/lib/subCourses.ts': ['data'],
  'convex/subCourses.test.ts': ['data'],
  'src/chat/parts.ts': ['data'],
  'src/types.ts': ['output', 'result']
};

const OUTSIDE_API_KEYS: Record<string, string[]> = {
  'convex/finder/videoSearch.ts': ['q'],
  'convex/lib/javascriptSampleRunner.ts': ['info'],
  'src/pages/RetiredCoursePage.tsx': ['params'],
  'src/pages/GeneratedCoursePage.tsx': ['params'],
  'src/pages/PlatformChatPage.tsx': ['params'],
  'convex/checks/linksAndVideos/check.test.ts': ['items'],
  'convex/finder/videoSearch.test.ts': ['items'],
  'scripts/polarSetup.ts': ['value', 'func'],
  'scripts/polarSetup.test.ts': ['items', 'func'],
  'src/env.d.ts': ['data'],
  'src/app/api/desktop/session/route.ts': ['data'],
  'src/app/api/desktop/sign-in/route.ts': ['data']
};

function mergeExceptions(...groups: Record<string, string[]>[]): Record<string, string[]> {
  const merged: Record<string, string[]> = {};
  for (const group of groups)
    for (const [file, names] of Object.entries(group)) merged[file] = [...(merged[file] ?? []), ...names];
  return merged;
}

export const EXCEPTIONS = mergeExceptions(
  STORED_COURSE_FIELDS,
  CONVEX_FUNCTION_SHAPES,
  AI_SDK_MESSAGE_PARTS,
  OUTSIDE_API_KEYS
);

const VALIDATOR_BUILDERS = new Set(['object', 'defineTable', 'defineSchema']);
const CONVEX_FUNCTION_BUILDERS =
  /^(query|mutation|action|internalQuery|internalMutation|internalAction|httpAction|[a-z][A-Za-z]*(Query|Mutation|Action))$/;

function isExcluded(relativePath: string, excludedPaths: string[]): boolean {
  return excludedPaths.some((excluded) => relativePath === excluded || relativePath.startsWith(`${excluded}/`));
}

function isExternalPath(path: string): boolean {
  return path.includes('/node_modules/') && !/\/lib(\.[a-z0-9.]+)?\.d\.ts$/.test(path);
}

function listSourceFiles(root: string, directory: string, excludedPaths: string[]): string[] {
  const absoluteDirectory = join(root, directory);
  if (!existsSync(absoluteDirectory)) return [];
  const found: string[] = [];
  for (const entry of readdirSync(absoluteDirectory)) {
    const relativePath = directory === '.' ? entry : `${directory}/${entry}`;
    if (entry === 'node_modules' || isExcluded(relativePath, excludedPaths)) continue;
    const absolutePath = join(root, relativePath);
    if (statSync(absolutePath).isDirectory()) found.push(...listSourceFiles(root, relativePath, excludedPaths));
    else if (SOURCE_EXTENSIONS.test(entry)) found.push(relativePath);
  }
  return found;
}

function calleeName(call: Node): string | undefined {
  if (call.kind !== SyntaxKind.CallExpression) return undefined;
  const callee = (call as unknown as { expression: Node }).expression;
  if (callee.kind === SyntaxKind.Identifier) return (callee as unknown as { text: string }).text;
  if (callee.kind === SyntaxKind.PropertyAccessExpression)
    return (callee as unknown as { name: { text: string } }).name.text;
  return undefined;
}

function isValidatorShape(objectLiteral: Node): boolean {
  const parent = objectLiteral.parent;
  const builder = calleeName(parent);
  if (builder !== undefined && VALIDATOR_BUILDERS.has(builder)) return true;
  if (parent.kind === SyntaxKind.PropertyAssignment) {
    const key = propertyNameText(parent);
    const config = parent.parent;
    const builderOfConfig = calleeName(config.parent);
    if (
      (key === 'args' || key === 'returns') &&
      builderOfConfig !== undefined &&
      CONVEX_FUNCTION_BUILDERS.test(builderOfConfig)
    )
      return true;
  }
  return false;
}

function propertyNameText(node: Node): string | undefined {
  const name = (node as unknown as { name?: Node }).name;
  if (name === undefined) return undefined;
  if (name.kind === SyntaxKind.Identifier || name.kind === SyntaxKind.PrivateIdentifier)
    return (name as unknown as { text: string }).text;
  return undefined;
}

function constituentsOf(checker: Checker, type: Type): Type[] {
  const constraint = checker.getBaseConstraintOfType(type);
  const types = constraint === undefined || constraint.id === type.id ? [type] : [type, constraint];
  return types.flatMap((each) => (each.isUnionType() || each.isIntersectionType() ? [...each.getTypes()] : [each]));
}

function hasExternalShape(checker: Checker, type: Type): boolean {
  const alias = type.getAliasSymbol();
  if (alias?.declarations.some((declaration) => isExternalPath(declaration.path))) return true;
  return checker
    .getIndexInfosOfType(type)
    .some((indexInfo) => indexInfo.declaration !== undefined && isExternalPath(indexInfo.declaration.path));
}

function typeHasOutsideProperty(checker: Checker, type: Type, name: string, property: Node): boolean {
  for (const candidate of constituentsOf(checker, type)) {
    const contextualProperty = checker.getPropertyOfType(candidate, name);
    if (contextualProperty !== undefined) {
      const isOnlyThisKey =
        contextualProperty.declarations.length === 1 &&
        contextualProperty.declarations[0].path === property.getSourceFile().path &&
        contextualProperty.declarations[0].kind === property.kind;
      if (!isOnlyThisKey) return true;
    }
    if (hasExternalShape(checker, candidate)) return true;
  }
  return false;
}

function declaredArgumentType(checker: Checker, objectLiteral: Node): { type: Type; path: string[] } | undefined {
  const path: string[] = [];
  let node = objectLiteral;
  while (
    node.parent.kind === SyntaxKind.PropertyAssignment &&
    node.parent.parent.kind === SyntaxKind.ObjectLiteralExpression
  ) {
    const key = propertyNameText(node.parent);
    if (key === undefined) return undefined;
    path.unshift(key);
    node = node.parent.parent;
  }
  const call = node.parent;
  if (call.kind !== SyntaxKind.CallExpression && call.kind !== SyntaxKind.NewExpression) return undefined;
  const callArguments = (call as unknown as { arguments?: readonly Node[] }).arguments ?? [];
  const argumentIndex = callArguments.indexOf(node);
  if (argumentIndex < 0) return undefined;
  const declaration = checker.getResolvedSignature(call as never)?.declaration;
  if (declaration === undefined || !isExternalPath(declaration.path)) return undefined;
  const parameters = (declaration.resolve() as unknown as { parameters?: readonly Node[] } | undefined)?.parameters;
  const typeNode = (parameters?.[Math.min(argumentIndex, parameters.length - 1)] as unknown as { type?: Node })?.type;
  if (typeNode === undefined) return undefined;
  const type = checker.getTypeFromTypeNode(typeNode as never);
  return type === undefined ? undefined : { type, path };
}

function libraryParameterDeclares(checker: Checker, objectLiteral: Node, name: string): boolean {
  const declared = declaredArgumentType(checker, objectLiteral);
  if (declared === undefined) return false;
  let types = constituentsOf(checker, declared.type);
  for (const key of declared.path) {
    types = types.flatMap((type) => {
      const member = checker.getPropertyOfType(type, key);
      const memberType = member === undefined ? undefined : checker.getTypeOfSymbol(member);
      return memberType === undefined ? [] : constituentsOf(checker, memberType);
    });
  }
  return types.some((type) => checker.getPropertyOfType(type, name) !== undefined || hasExternalShape(checker, type));
}

function contextualPropertyIsDeclaredElsewhere(checker: Checker, objectLiteral: Node, property: Node): boolean {
  const name = propertyNameText(property);
  if (name === undefined) return true;
  const contextualType = checker.getContextualType(objectLiteral as never);
  if (contextualType !== undefined && typeHasOutsideProperty(checker, contextualType, name, property)) return true;
  return libraryParameterDeclares(checker, objectLiteral, name);
}

function typeDeclaresProperty(checker: Checker, type: Type | undefined, name: string, ownPath: string): boolean {
  if (type === undefined) return false;
  const candidates: readonly Type[] = type.isUnionType() || type.isIntersectionType() ? type.getTypes() : [type];
  return candidates.some((candidate) => {
    const property = checker.getPropertyOfType(candidate, name);
    if (property === undefined) return false;
    if (property.declarations.length === 0) return true;
    return property.declarations.some(
      (declaration) => declaration.path !== ownPath || declaration.kind !== SyntaxKind.BindingElement
    );
  });
}

function collectBindingNames(checker: Checker, binding: Node | undefined, report: (identifier: Node) => void) {
  if (binding === undefined) return;
  if (binding.kind === SyntaxKind.Identifier) {
    report(binding);
    return;
  }
  if (binding.kind !== SyntaxKind.ObjectBindingPattern && binding.kind !== SyntaxKind.ArrayBindingPattern) return;
  for (const bindingElement of (binding as unknown as BindingPattern).elements) {
    if (bindingElement.kind !== SyntaxKind.BindingElement) continue;
    const { name, propertyName, dotDotDotToken } = bindingElement as unknown as {
      name?: Node;
      propertyName?: Node;
      dotDotDotToken?: Node;
    };
    const isShorthand =
      binding.kind === SyntaxKind.ObjectBindingPattern &&
      propertyName === undefined &&
      dotDotDotToken === undefined &&
      name?.kind === SyntaxKind.Identifier;
    if (isShorthand) {
      const text = (name as unknown as { text: string }).text;
      const patternType = checker.getTypeAtLocation(binding);
      if (typeDeclaresProperty(checker, patternType, text, binding.getSourceFile().path)) continue;
    }
    collectBindingNames(checker, name, report);
  }
}

function isInsideAmbientModule(node: Node): boolean {
  for (let ancestor = node.parent; ancestor !== undefined; ancestor = ancestor.parent) {
    if (ancestor.kind === SyntaxKind.ModuleDeclaration) return true;
    if (ancestor.kind === SyntaxKind.SourceFile) return false;
  }
  return false;
}

function copiesFieldOfSameName(property: Node): boolean {
  const name = propertyNameText(property);
  const initializer = (property as unknown as { initializer?: Node }).initializer;
  if (name === undefined || initializer === undefined) return false;
  if (initializer.kind !== SyntaxKind.PropertyAccessExpression) return false;
  return (initializer as unknown as { name: { text: string } }).name.text === name;
}

function isOwnObjectLiteralKey(checker: Checker, property: Node): boolean {
  const objectLiteral = property.parent;
  if (isValidatorShape(objectLiteral)) return false;
  if (property.kind === SyntaxKind.PropertyAssignment && copiesFieldOfSameName(property)) return false;
  return !contextualPropertyIsDeclaredElsewhere(checker, objectLiteral, property);
}

const DECLARATION_KINDS = new Set([
  SyntaxKind.VariableDeclaration,
  SyntaxKind.Parameter,
  SyntaxKind.FunctionDeclaration,
  SyntaxKind.FunctionExpression,
  SyntaxKind.ClassDeclaration,
  SyntaxKind.ClassExpression,
  SyntaxKind.InterfaceDeclaration,
  SyntaxKind.TypeAliasDeclaration,
  SyntaxKind.EnumDeclaration,
  SyntaxKind.EnumMember
]);

const MEMBER_KINDS = new Set([
  SyntaxKind.PropertySignature,
  SyntaxKind.MethodSignature,
  SyntaxKind.PropertyDeclaration,
  SyntaxKind.MethodDeclaration,
  SyntaxKind.GetAccessor,
  SyntaxKind.SetAccessor,
  SyntaxKind.PropertyAssignment
]);

function checkSourceFile(
  sourceFile: SourceFile,
  relativePath: string,
  checker: Checker,
  exceptedProperties: Set<string>,
  problems: NameProblem[]
) {
  const report = (identifier: Node) => {
    const name = (identifier as unknown as { text: string }).text;
    const problem = findNameProblem(name);
    if (problem === null) return;
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(identifier.getStart(sourceFile));
    problems.push({ file: relativePath, line: line + 1, column: character + 1, name, problem });
  };
  const reportName = (declaration: Node) => {
    const name = (declaration as unknown as { name?: Node }).name;
    if (name === undefined) return;
    if (name.kind === SyntaxKind.Identifier || name.kind === SyntaxKind.PrivateIdentifier) report(name);
    else collectBindingNames(checker, name, report);
  };
  const visit = (node: Node) => {
    if (DECLARATION_KINDS.has(node.kind)) {
      if (!isInsideAmbientModule(node)) reportName(node);
    } else if (MEMBER_KINDS.has(node.kind)) {
      const name = propertyNameText(node);
      const isExcepted = name !== undefined && exceptedProperties.has(name);
      const isObjectLiteralMember = node.parent.kind === SyntaxKind.ObjectLiteralExpression;
      if (
        !isExcepted &&
        !isInsideAmbientModule(node) &&
        (!isObjectLiteralMember || isOwnObjectLiteralKey(checker, node))
      )
        reportName(node);
    }
    node.forEachChild(visit);
  };
  visit(sourceFile);
}

export function checkNames(options: CheckNamesOptions): { problems: NameProblem[]; uncovered: string[] } {
  const root = resolve(options.root);
  const wanted = new Set(
    options.directories.flatMap((directory) => listSourceFiles(root, directory, options.excludedPaths))
  );
  const problems: NameProblem[] = [];
  const api = new API({ cwd: root });
  try {
    const snapshot = api.updateSnapshot({ openProjects: options.projects.map((project) => join(root, project)) });
    const programs: Program[] = snapshot.getProjects().map((project) => project.program);
    const checkers = new Map(snapshot.getProjects().map((project) => [project.program, project.checker]));
    for (const program of programs) {
      const checker = checkers.get(program);
      if (checker === undefined) continue;
      for (const fileName of program.getSourceFileNames()) {
        const relativePath = relative(root, fileName).split(sep).join('/');
        if (!wanted.has(relativePath)) continue;
        wanted.delete(relativePath);
        const sourceFile = program.getSourceFile(fileName);
        if (sourceFile === undefined) continue;
        checkSourceFile(sourceFile, relativePath, checker, new Set(options.exceptions[relativePath] ?? []), problems);
      }
    }
  } finally {
    api.close();
  }
  problems.sort(
    (left, right) => left.file.localeCompare(right.file) || left.line - right.line || left.column - right.column
  );
  return { problems, uncovered: [...wanted].sort() };
}

function main() {
  const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
  const { problems, uncovered } = checkNames({
    root,
    projects: [
      'tsconfig.json',
      'tsconfig.native.json',
      'convex/tsconfig.json',
      'evals/tsconfig.json',
      'scripts/tsconfig.json'
    ],
    directories: ['src', 'convex', 'scripts', 'evals'],
    excludedPaths: EXCLUDED_PATHS,
    exceptions: EXCEPTIONS
  });
  for (const file of uncovered) console.log(`${file}: not in any tsconfig project, so its names were not checked`);
  for (const { file, line, name, problem } of problems) console.log(`${file}:${line} ${name}: ${problem}`);
  if (problems.length > 0 || uncovered.length > 0) {
    console.log(`${problems.length} unreadable names`);
    process.exit(1);
  }
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
