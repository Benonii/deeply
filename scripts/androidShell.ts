import { PRODUCTION_WEB_URL } from '../src/lib/deployment.ts';

export interface ShellChange {
  file: string;
  find: string;
  replacement: string;
}

const SHELL_FOLDER = 'src/main/java/dev/farmjs/mobile/shell';

const MAIN_ACTIVITY = `${SHELL_FOLDER}/MainActivity.kt`;

const PAGE = `${SHELL_FOLDER}/Page.kt`;

const SCREEN = `${SHELL_FOLDER}/Screen.kt`;

const LOST_PAGE_CODE = `            override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean {
                host?.onLoadError(this@Page)
                return true
            }

            override fun onPageFinished`;

const SAVED_THEME_CODE = `    private fun applySavedTheme() {
        val choice = getSharedPreferences("deeply", MODE_PRIVATE).getString("deeply-color-scheme", null)
        androidx.appcompat.app.AppCompatDelegate.setDefaultNightMode(
            when (choice) {
                "dark" -> androidx.appcompat.app.AppCompatDelegate.MODE_NIGHT_YES
                "system" -> androidx.appcompat.app.AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM
                else -> androidx.appcompat.app.AppCompatDelegate.MODE_NIGHT_NO
            }
        )
    }

    private fun showClearBars() {
        val clear = android.graphics.Color.TRANSPARENT
        val bars = androidx.activity.SystemBarStyle.auto(clear, clear) { resources ->
            resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
        }
        enableEdgeToEdge(bars, bars)
    }

    private fun openExternal`;

export const APP_CHANGES: ShellChange[] = [
  { file: 'build.gradle.kts', find: 'compileSdk = 35', replacement: 'compileSdk = 36' },
  { file: 'build.gradle.kts', find: 'targetSdk = 35', replacement: 'targetSdk = 36' },
  {
    file: MAIN_ACTIVITY,
    find: '        enableEdgeToEdge()\n        super.onCreate(savedInstanceState)',
    replacement: '        applySavedTheme()\n        super.onCreate(savedInstanceState)\n        showClearBars()'
  },
  {
    file: MAIN_ACTIVITY,
    find: '        enableEdgeToEdge()\n        // Behind',
    replacement: '        showClearBars()\n        // Behind'
  },
  { file: MAIN_ACTIVITY, find: '    private fun openExternal', replacement: SAVED_THEME_CODE },
  {
    file: MAIN_ACTIVITY,
    find: 'val next = newConfig.uiMode',
    replacement: 'val next = resources.configuration.uiMode'
  },
  {
    file: MAIN_ACTIVITY,
    find: 'maxOf(bars.bottom, ime.bottom) else 0',
    replacement:
      'maxOf(bars.bottom, ime.bottom) else ime.bottom\n            if (config.tabs.isNotEmpty()) bottomNav.visibility = if (ime.bottom > 0) View.GONE else View.VISIBLE'
  },
  { file: MAIN_ACTIVITY, find: 'POOL_SIZE = 2', replacement: 'POOL_SIZE = 0' },
  { file: PAGE, find: '            override fun onPageFinished', replacement: LOST_PAGE_CODE },
  {
    file: SCREEN,
    find: 'val toolbar = MaterialToolbar(context)',
    replacement: 'val toolbar = MaterialToolbar(context).apply { visibility = View.GONE }'
  },
  {
    file: SCREEN,
    find: '        toolbar.setNavigationIcon(icon)',
    replacement: '        toolbar.visibility = View.VISIBLE\n        toolbar.setNavigationIcon(icon)'
  }
];

const LOCAL_WEB_URL = 'http://localhost:3000';

const DEFAULT_CHIPS = 'listOf("arm64-v8a", "x86_64")';

export const PHONE_CHANGES: ShellChange[] = [
  { file: 'build.gradle.kts', find: DEFAULT_CHIPS, replacement: 'listOf("arm64-v8a", "armeabi-v7a")' }
];

export const EMULATOR_CHANGES: ShellChange[] = [
  {
    file: 'src/main/assets/farm-routes.json',
    find: `"${PRODUCTION_WEB_URL}"`,
    replacement: `"${LOCAL_WEB_URL}"`
  },
  { file: 'build.gradle.kts', find: DEFAULT_CHIPS, replacement: 'listOf("x86_64")' },
  {
    file: 'src/main/res/xml/network_security_config.xml',
    find: 'cleartextTrafficPermitted="false"',
    replacement: 'cleartextTrafficPermitted="true"'
  }
];

export function changeShellText(text: string, { file, find, replacement }: ShellChange): string {
  const [before, after, ...repeats] = text.split(find);
  if (before === undefined || after === undefined || repeats.length > 0)
    throw new Error(`${file} should hold this once: ${find}`);
  return `${before}${replacement}${after}`;
}
