import { REPORT_MARKER, STEP_MARKER } from './codeLogicRun';

import type { CodeLogicPlan } from './types';

const TOP_LEVEL_IMPORT = /^(?:from\s+([\w.]+)\s+import\b.*|import\s+[^()\\\n]+)$/gm;

const PYTHON_TRACER_SOURCE = `
import ast
import copy
import json
import sys

SAMPLE_FILE = '<sample>'
MISSING = object()
DEFINITION_NODES = (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef, ast.Import, ast.ImportFrom)

tree = ast.parse(plan['code'], SAMPLE_FILE)
namespace = {'__name__': '__main__'}
top_level_party = next((party['id'] for party in plan['parties'] if party['isTopLevel']), None)
object_parties = [party for party in plan['parties'] if not party['isTopLevel']]
events = []
holds = []
callers = {}
current_step = [None]


def normalize(name):
    return name.lower().replace('_', '')


def find_start(node):
    return min([node.lineno] + [decorator.lineno for decorator in getattr(node, 'decorator_list', [])])


def list_definitions(nodes, prefix):
    definitions = []
    for node in nodes:
        if isinstance(node, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef)):
            qualified_name = prefix + node.name
            definitions.append({'name': node.name, 'qualifiedName': qualified_name, 'start': find_start(node), 'end': node.end_lineno})
            if isinstance(node, ast.ClassDef):
                definitions.extend(list_definitions(node.body, qualified_name + '.'))
        elif isinstance(node, (ast.Assign, ast.AnnAssign)) and not prefix:
            targets = node.targets if isinstance(node, ast.Assign) else [node.target]
            for target in targets:
                if isinstance(target, ast.Name):
                    definitions.append({'name': target.id, 'qualifiedName': target.id, 'start': find_start(node), 'end': node.end_lineno})
    return definitions


def find_step(line):
    for index, step in enumerate(plan['steps']):
        if any(first <= line <= last for first, last in step['lines']):
            return index
    return None


def group_statements():
    groups = []
    for node in tree.body:
        step = find_step(find_start(node))
        if step is None and groups:
            step = groups[-1][0]
        if groups and groups[-1][0] == step:
            groups[-1][1].append(node)
        else:
            groups.append((step, [node]))
    return groups


def resolve(party):
    wanted = normalize(party['identifier'])
    name = next((name for name in namespace if normalize(name) == wanted), None)
    return MISSING if name is None else namespace[name]


def is_data(value):
    return value is not MISSING and type(value).__module__ == 'builtins' and not callable(value) and not isinstance(value, type(sys))


def find_function_party(code):
    for party in object_parties:
        if getattr(resolve(party), '__code__', None) is code:
            return party['id']
    return None


def find_party_of_receiver(frame):
    code = frame.f_code
    if code.co_filename != SAMPLE_FILE:
        return None
    function_party = find_function_party(code)
    if function_party is not None or code.co_argcount == 0:
        return function_party
    receiver = frame.f_locals.get(code.co_varnames[0], MISSING)
    for party in object_parties:
        value = resolve(party)
        if value is MISSING or is_data(value):
            continue
        if (isinstance(value, type) and isinstance(receiver, value)) or receiver is value:
            return party['id']
    return None


def find_party_of_frame(frame):
    while frame is not None:
        if frame.f_code.co_filename == SAMPLE_FILE and frame.f_code.co_name == '<module>':
            return top_level_party
        party = find_party_of_receiver(frame)
        if party is not None:
            return party
        frame = frame.f_back
    return None


def record_return(frame, event, argument):
    if event == 'return':
        caller, callee = callers.pop(id(frame), (None, None))
        if caller is not None:
            events.append({'step': current_step[0], 'kind': 'return', 'from': callee, 'to': caller, 'method': frame.f_code.co_name})
    return record_return


def trace(frame, event, argument):
    if event != 'call':
        return None
    callee = find_party_of_receiver(frame)
    if callee is None:
        return None
    caller = find_party_of_frame(frame.f_back)
    if caller is None or caller == callee:
        return None
    events.append({'step': current_step[0], 'kind': 'call', 'from': caller, 'to': callee, 'method': frame.f_code.co_name})
    callers[id(frame)] = (caller, callee)
    frame.f_trace_lines = False
    return record_return


def snapshot_data():
    snapshots = {}
    for party in object_parties:
        value = resolve(party)
        if value is not MISSING and is_data(value):
            snapshots[party['id']] = copy.deepcopy(value)
    return snapshots


def record_changes(before, step):
    for party, value in snapshot_data().items():
        if before.get(party, MISSING) is MISSING or before[party] != value:
            events.append({'step': step, 'kind': 'change', 'from': None, 'to': party, 'method': None})


def check_holds(step):
    for hold in plan['steps'][step]['holds']:
        result = {'step': step, 'position': hold['position']}
        try:
            result['isTrue'] = bool(eval(hold['check'], namespace))
        except Exception as error:
            result.update({'isTrue': False, 'error': f'{type(error).__name__}: {error}'})
        holds.append(result)


def run_groups(groups):
    for position, (step, nodes) in enumerate(groups):
        current_step[0] = step
        print(f'{STEP_MARKER}{step}', flush=True)
        before = snapshot_data()
        code = compile(ast.Module(body=nodes, type_ignores=[]), SAMPLE_FILE, 'exec')
        sys.settrace(trace)
        try:
            exec(code, namespace)
        finally:
            sys.settrace(None)
        record_changes(before, step)
        is_last_group_of_step = all(later_step != step for later_step, _ in groups[position + 1:])
        if step is not None and is_last_group_of_step:
            check_holds(step)


report = {
    'statements': [
        {'start': find_start(node), 'end': node.end_lineno, 'isDefinition': isinstance(node, DEFINITION_NODES)}
        for node in tree.body
    ],
    'definitions': list_definitions(tree.body, ''),
    'events': events,
    'holds': holds
}
try:
    run_groups(group_statements())
except BaseException as error:
    report['error'] = f'{type(error).__name__}: {error}'
report['dataParties'] = [party['id'] for party in object_parties if is_data(resolve(party))]
print(REPORT_MARKER + json.dumps(report))
`;

const listImportsForPackageLoading = (code: string): string => {
  const imports = [...code.matchAll(TOP_LEVEL_IMPORT)].map((match) =>
    match[1] === undefined ? match[0] : `import ${match[1]}`
  );
  return imports.length === 0 ? '' : `if False:\n${imports.map((line) => `    ${line}`).join('\n')}\n`;
};

export function buildPythonTracer(plan: CodeLogicPlan): string {
  return [
    listImportsForPackageLoading(plan.code),
    'import json',
    `STEP_MARKER = ${JSON.stringify(STEP_MARKER)}`,
    `REPORT_MARKER = ${JSON.stringify(REPORT_MARKER)}`,
    `plan = json.loads(${JSON.stringify(JSON.stringify(plan))})`,
    PYTHON_TRACER_SOURCE
  ].join('\n');
}
