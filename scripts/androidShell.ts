import { PRODUCTION_WEB_URL } from '../src/lib/deployment.ts';
import { PHONE_BACK_EVENT } from '../src/lib/phoneBackEvent.ts';

export interface ShellChange {
  file: string;
  find: string;
  replacement: string;
}

const APP_VERSION = 3;

export const SHELL_FOLDER = 'src/main/java/dev/farmjs/mobile/shell';

const MAIN_ACTIVITY = `${SHELL_FOLDER}/MainActivity.kt`;

const PAGE = `${SHELL_FOLDER}/Page.kt`;

const NAVIGATOR = `${SHELL_FOLDER}/Navigator.kt`;

const BRIDGE_SCRIPT = 'src/main/assets/farm-bridge.js';

const MANIFEST = 'src/main/AndroidManifest.xml';

const LOST_PAGE_CODE = `            override fun onRenderProcessGone(view: WebView, detail: android.webkit.RenderProcessGoneDetail): Boolean {
                phone.restartLostPage()
                return true
            }

            override fun doUpdateVisitedHistory(view: WebView, url: String?, isReload: Boolean) = phone.rememberPage(url)

            override fun onPageFinished`;

const PAGE_REQUEST_CODE = `        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                view: WebView,
                done: android.webkit.ValueCallback<Array<Uri>>,
                request: FileChooserParams,
            ): Boolean = phone.files.choose(done, request)

            override fun onShowCustomView(view: android.view.View, page: CustomViewCallback) = phone.showVideo(view, page)

            override fun onHideCustomView() {
                phone.closeVideo()
            }
`;

const PAGE_METHODS = `    fun goBack(leaveApp: () -> Unit) {
        webView.evaluateJavascript("!window.dispatchEvent(new Event('${PHONE_BACK_EVENT}', { cancelable: true }))") { isHandled ->
            when {
                isHandled == "true" -> Unit
                webView.canGoBack() -> webView.goBack()
                else -> leaveApp()
            }
        }
    }

    private fun showNoConnection(url: String) {
        val night = android.content.res.Configuration.UI_MODE_NIGHT_YES
        val isDark = webView.resources.configuration.uiMode and night == night
        val page = webView.resources.openRawResource(R.raw.no_connection).bufferedReader().use { it.readText() }
            .replace("PAGE_ADDRESS", android.text.TextUtils.htmlEncode(url))
            .replace("<html", if (isDark) "<html class=\\"is-dark\\"" else "<html")
        webView.loadDataWithBaseURL(url, page, "text/html", "utf-8", url)
    }

    fun load(url: String) {`;

const SCREEN_START_CODE = `        setContentView(root)
        phone = PhoneScreen(this, config, root, ::openExternal)
`;

const ACTIVITY_METHODS = `    override fun onSaveInstanceState(state: Bundle) {
        super.onSaveInstanceState(state)
        phone.savePage(state)
    }

    private fun showClearBars() {
        val clear = android.graphics.Color.TRANSPARENT
        val bars = androidx.activity.SystemBarStyle.auto(clear, clear) { resources ->
            resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
        }
        enableEdgeToEdge(bars, bars)
    }

    private fun openExternal`;

const MANIFEST_PARTS = `        <provider
            android:name="androidx.core.content.FileProvider"
            android:authorities="\${applicationId}.photos"
            android:exported="false"
            android:grantUriPermissions="true">
            <meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/photo_paths" />
        </provider>
        <activity
            android:name=".SignedInActivity"
            android:exported="true"
            android:theme="@android:style/Theme.NoDisplay">
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="deeply" android:host="signed-in" />
            </intent-filter>
        </activity>
    </application>`;

const INTERNET_PERMISSION = '    <uses-permission android:name="android.permission.INTERNET" />';

const PERMISSIONS = `${INTERNET_PERMISSION}
    <uses-permission android:name="android.permission.RECORD_AUDIO" />
    <uses-permission android:name="android.permission.MODIFY_AUDIO_SETTINGS" />
    <uses-feature android:name="android.hardware.microphone" android:required="false" />`;

export const SHELL_CHANGES: ShellChange[] = [
  { file: 'build.gradle.kts', find: 'compileSdk = 35', replacement: 'compileSdk = 36' },
  { file: 'build.gradle.kts', find: 'targetSdk = 35', replacement: 'targetSdk = 36' },
  { file: 'build.gradle.kts', find: 'versionCode = 1', replacement: `versionCode = ${APP_VERSION}` },
  { file: 'build.gradle.kts', find: 'versionName = "1.0"', replacement: `versionName = "${APP_VERSION}"` },
  { file: MANIFEST, find: INTERNET_PERMISSION, replacement: PERMISSIONS },
  { file: MANIFEST, find: '    </application>', replacement: MANIFEST_PARTS },
  {
    file: MANIFEST,
    find: 'android:windowSoftInputMode',
    replacement: 'android:launchMode="singleTop"\n            android:windowSoftInputMode'
  },
  {
    file: MAIN_ACTIVITY,
    find: '    private lateinit var navigator: Navigator',
    replacement:
      '    lateinit var phone: PhoneScreen\n        private set\n    private lateinit var navigator: Navigator'
  },
  {
    file: MAIN_ACTIVITY,
    find: '        enableEdgeToEdge()\n        super.onCreate(savedInstanceState)',
    replacement: '        useSavedTheme(this)\n        super.onCreate(savedInstanceState)\n        showClearBars()'
  },
  {
    file: MAIN_ACTIVITY,
    find: '        enableEdgeToEdge()\n        // Behind',
    replacement: '        showClearBars()\n        // Behind'
  },
  {
    file: MAIN_ACTIVITY,
    find: 'val next = newConfig.uiMode',
    replacement: 'val next = resources.configuration.uiMode'
  },
  { file: MAIN_ACTIVITY, find: '        setContentView(root)\n', replacement: SCREEN_START_CODE },
  { file: MAIN_ACTIVITY, find: '            insets\n', replacement: '            WindowInsetsCompat.CONSUMED\n' },
  {
    file: MAIN_ACTIVITY,
    find: '        navigator.start()',
    replacement: '        navigator.start(PhoneScreen.readPage(savedInstanceState))'
  },
  { file: MAIN_ACTIVITY, find: '    private fun openExternal', replacement: ACTIVITY_METHODS },
  { file: MAIN_ACTIVITY, find: 'POOL_SIZE = 2', replacement: 'POOL_SIZE = 0' },
  {
    file: NAVIGATOR,
    find: '    fun start() = selectTab(0)',
    replacement: '    fun start(page: Uri?) = selectTab(0, page)'
  },
  {
    file: NAVIGATOR,
    find: '            rule.presentation == "modal" ->',
    replacement:
      '            from.page != null && !rule.native -> from.load(url.toString())\n            rule.presentation == "modal" ->'
  },
  {
    file: NAVIGATOR,
    find: 'modal != null || stacks[current].size > 1 || current != 0',
    replacement: 'stacks[current].isNotEmpty()'
  },
  {
    file: NAVIGATOR,
    find: '                current != 0 -> selectTab(0)',
    replacement: '                else -> goBackInPage()'
  },
  {
    file: NAVIGATOR,
    find: '    private fun canGoBack()',
    replacement: `    private fun goBackInPage() {
        val activity = context as MainActivity
        if (activity.phone.closeVideo()) return
        val page = stacks[current].lastOrNull()?.page ?: return
        page.goBack { activity.moveTaskToBack(true) }
    }

    private fun canGoBack()`
  },
  {
    file: PAGE,
    find: '    val webView = WebView(context)\n',
    replacement: '    private val phone = (context as MainActivity).phone\n    val webView = WebView(context)\n'
  },
  { file: PAGE, find: '            override fun onPageFinished', replacement: LOST_PAGE_CODE },
  {
    file: PAGE,
    find: '                host?.onCommitVisible(this@Page)',
    replacement: '                host?.onCommitVisible(this@Page)\n                phone.hideCover()'
  },
  {
    file: PAGE,
    find: 'if (request.isForMainFrame && error.errorCode in UNREACHABLE) host?.onLoadError(this@Page)',
    replacement: `if (!request.isForMainFrame || error.errorCode !in UNREACHABLE) return
                host?.onLoadError(this@Page)
                showNoConnection(request.url.toString())`
  },
  {
    file: PAGE,
    find: '        webView.webChromeClient = object : WebChromeClient() {\n',
    replacement: PAGE_REQUEST_CODE
  },
  { file: PAGE, find: '    fun load(url: String) {', replacement: PAGE_METHODS },
  {
    file: `${SHELL_FOLDER}/Screen.kt`,
    find: 'val toolbar = MaterialToolbar(context)',
    replacement: 'val toolbar = MaterialToolbar(context).apply { visibility = View.GONE }'
  },
  {
    file: `${SHELL_FOLDER}/FarmBridge.kt`,
    find: '                "call" -> call(message)',
    replacement:
      '                "call" -> call(message)\n                "deeply" -> (webView.context as MainActivity).phone.answer(message)'
  },
  { file: BRIDGE_SCRIPT, find: 'if (rendering > 0) return false;', replacement: 'return false;' },
  {
    file: BRIDGE_SCRIPT,
    find: 'if (typeof instance.prefetch === "function") instance.prefetch = () => Promise.resolve();',
    replacement: ''
  }
];

const LOCAL_WEB_URL = 'http://localhost:3000';

export const EMULATOR_CHANGES: ShellChange[] = [
  {
    file: 'src/main/assets/farm-routes.json',
    find: `"${PRODUCTION_WEB_URL}"`,
    replacement: `"${LOCAL_WEB_URL}"`
  },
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
