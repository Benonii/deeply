import { execFileSync } from 'node:child_process';
import { cpSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

import { changeShellText, EMULATOR_CHANGES, SHELL_CHANGES, SHELL_FOLDER } from './androidShell.ts';

const PROJECT_FOLDER = join('.farm', 'output', 'mobile', 'android');

const APP_FOLDER = join(PROJECT_FOLDER, 'app');

const RESOURCES_FOLDER = join(APP_FOLDER, 'src', 'main', 'res');

const DEEPLY_RESOURCES = join('mobile', 'android', 'res');

const DEEPLY_CODE = join('mobile', 'android', 'java');

const UNSIGNED_APP = join(APP_FOLDER, 'build', 'outputs', 'apk', 'release', 'app-release-unsigned.apk');

const BUILD_TOOLS = join(process.env.ANDROID_HOME ?? '', 'build-tools', '36.0.0');

const SIGNING_KEY = process.env.ANDROID_TEST_KEY ?? join(homedir(), '.android', 'debug.keystore');

const SIGNING_PASSWORD = process.env.ANDROID_TEST_KEY_PASSWORD ?? 'android';

const isEmulatorBuild = process.argv.includes('--emulator');

const FINISHED_APP = join('.farm', 'output', 'mobile', isEmulatorBuild ? 'deeply-emulator.apk' : 'deeply.apk');

function runCommand(command: string, parameters: string[], folder = '.') {
  execFileSync(command, parameters, { cwd: folder, stdio: 'inherit' });
}

function changeShell() {
  for (const change of [...SHELL_CHANGES, ...(isEmulatorBuild ? EMULATOR_CHANGES : [])]) {
    const changedFile = join(APP_FOLDER, change.file);
    writeFileSync(changedFile, changeShellText(readFileSync(changedFile, 'utf8'), change));
  }
}

function signApp() {
  runCommand(join(BUILD_TOOLS, 'zipalign'), ['-f', '-P', '16', '4', UNSIGNED_APP, FINISHED_APP]);
  const password = `pass:${SIGNING_PASSWORD}`;
  runCommand(join(BUILD_TOOLS, 'apksigner'), ['sign', '--ks', SIGNING_KEY, '--ks-pass', password, FINISHED_APP]);
}

runCommand('npx', ['farm', 'build', '--mobile', '--os', 'android']);
cpSync(DEEPLY_RESOURCES, RESOURCES_FOLDER, { recursive: true });
cpSync(DEEPLY_CODE, join(APP_FOLDER, SHELL_FOLDER), { recursive: true });
changeShell();
runCommand('./gradlew', ['assembleRelease', '--console=plain'], PROJECT_FOLDER);
signApp();
console.log(`The app is at ${FINISHED_APP}`);
