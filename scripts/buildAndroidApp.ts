import { execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, join } from 'node:path';

import { APP_CHANGES, changeShellText, EMULATOR_CHANGES, PHONE_CHANGES } from './androidShell.ts';

const PROJECT_FOLDER = join('.farm', 'output', 'mobile', 'android');

const APP_FOLDER = join(PROJECT_FOLDER, 'app');

const FONTS_FOLDER = join(APP_FOLDER, 'src', 'main', 'assets', 'fonts');

const RESOURCES_FOLDER = join(APP_FOLDER, 'src', 'main', 'res');

const DEEPLY_RESOURCES = join('mobile', 'android', 'res');

const UNSIGNED_APP = join(APP_FOLDER, 'build', 'outputs', 'apk', 'release', 'app-release-unsigned.apk');

const BUNDLER_CACHE = join(tmpdir(), 'metro-cache');

const DRAWING_LIBRARY = 'react-native-svg';

const FONT_FILES = [
  'lexend/400Regular/Lexend_400Regular.ttf',
  'lexend/500Medium/Lexend_500Medium.ttf',
  'lexend/600SemiBold/Lexend_600SemiBold.ttf',
  'jetbrains-mono/400Regular/JetBrainsMono_400Regular.ttf'
];

const BUILD_TOOLS = join(process.env.ANDROID_HOME ?? '', 'build-tools', '36.0.0');

const SIGNING_KEY = process.env.ANDROID_TEST_KEY ?? join(homedir(), '.android', 'debug.keystore');

const SIGNING_PASSWORD = process.env.ANDROID_TEST_KEY_PASSWORD ?? 'android';

const isEmulatorBuild = process.argv.includes('--emulator');

const FINISHED_APP = join('.farm', 'output', 'mobile', isEmulatorBuild ? 'deeply-emulator.apk' : 'deeply.apk');

function runCommand(command: string, parameters: string[], folder = '.') {
  execFileSync(command, parameters, { cwd: folder, stdio: 'inherit' });
}

function copyFonts() {
  mkdirSync(FONTS_FOLDER, { recursive: true });
  for (const fontFile of FONT_FILES)
    copyFileSync(join('node_modules', '@expo-google-fonts', fontFile), join(FONTS_FOLDER, basename(fontFile)));
}

function checkDrawingLibrary() {
  const linkedLibraries = readFileSync(join(PROJECT_FOLDER, 'autolinking.json'), 'utf8');
  if (!linkedLibraries.includes(DRAWING_LIBRARY))
    throw new Error(`${DRAWING_LIBRARY} is not linked. Keep it in dependencies, not devDependencies.`);
}

function changeShell() {
  for (const change of [...APP_CHANGES, ...(isEmulatorBuild ? EMULATOR_CHANGES : PHONE_CHANGES)]) {
    const changedFile = join(APP_FOLDER, change.file);
    writeFileSync(changedFile, changeShellText(readFileSync(changedFile, 'utf8'), change));
  }
}

function signApp() {
  runCommand(join(BUILD_TOOLS, 'zipalign'), ['-f', '-P', '16', '4', UNSIGNED_APP, FINISHED_APP]);
  const password = `pass:${SIGNING_PASSWORD}`;
  runCommand(join(BUILD_TOOLS, 'apksigner'), ['sign', '--ks', SIGNING_KEY, '--ks-pass', password, FINISHED_APP]);
}

rmSync(BUNDLER_CACHE, { recursive: true, force: true });
runCommand('npx', ['farm', 'build', '--mobile', '--os', 'android']);
checkDrawingLibrary();
copyFonts();
cpSync(DEEPLY_RESOURCES, RESOURCES_FOLDER, { recursive: true });
changeShell();
runCommand('./gradlew', ['assembleRelease', '--console=plain'], PROJECT_FOLDER);
signApp();
console.log(`The app is at ${FINISHED_APP}`);
