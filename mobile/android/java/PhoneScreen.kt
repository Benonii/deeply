package dev.farmjs.mobile.shell

import android.app.UiModeManager
import android.content.Context
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.SystemClock
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.LayoutParams.MATCH_PARENT
import android.webkit.WebChromeClient
import android.widget.FrameLayout
import android.widget.ImageView
import androidx.appcompat.app.AppCompatActivity
import androidx.appcompat.app.AppCompatDelegate
import androidx.core.content.ContextCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import org.json.JSONObject

private const val STORE_NAME = "deeply"
private const val THEME_KEY = "deeply-color-scheme"
private const val PAGE_KEY = "deeply-page"
private const val FADE_MILLISECONDS = 220L
private const val COVER_LIMIT_MILLISECONDS = 8_000L
private const val LOST_PAGE_MILLISECONDS = 10_000L

fun useSavedTheme(context: Context) {
    val choice = context.getSharedPreferences(STORE_NAME, Context.MODE_PRIVATE).getString(THEME_KEY, null)
    val (appMode, startMode) = when (choice) {
        "dark" -> AppCompatDelegate.MODE_NIGHT_YES to UiModeManager.MODE_NIGHT_YES
        "system" -> AppCompatDelegate.MODE_NIGHT_FOLLOW_SYSTEM to UiModeManager.MODE_NIGHT_AUTO
        else -> AppCompatDelegate.MODE_NIGHT_NO to UiModeManager.MODE_NIGHT_NO
    }
    AppCompatDelegate.setDefaultNightMode(appMode)
    if (Build.VERSION.SDK_INT >= 31) context.getSystemService(UiModeManager::class.java).setApplicationNightMode(startMode)
}

class PhoneScreen(
    private val activity: AppCompatActivity,
    private val config: RouteConfig,
    private val root: FrameLayout,
    private val openBrowser: (Uri) -> Unit,
) {
    val files = PhoneFiles(activity)
    private var shownPage: String? = null
    private var video: View? = null
    private var videoPage: WebChromeClient.CustomViewCallback? = null
    private val cover = createCover()

    init {
        root.addView(cover, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        root.postDelayed(::hideCover, COVER_LIMIT_MILLISECONDS)
    }

    fun answer(request: JSONObject) {
        when (request.optString("action")) {
            "theme" -> saveTheme(request.optString("choice"))
            "open-browser" -> openOwnPage(request.optString("path"))
            "save-text" -> files.saveText(request.optString("fileName"), request.optString("text"))
        }
    }

    fun rememberPage(url: String?) {
        if (url != null && config.isAppUrl(Uri.parse(url))) shownPage = url
    }

    fun savePage(state: Bundle) = state.putString(PAGE_KEY, shownPage)

    fun restartLostPage() {
        val now = SystemClock.elapsedRealtime()
        val isLostAgain = now - lastLostTime < LOST_PAGE_MILLISECONDS && lastLostTime > 0
        lastLostTime = now
        if (isLostAgain) activity.finish() else activity.recreate()
    }

    fun hideCover() {
        if (cover.parent == null || cover.tag != null) return
        cover.tag = "leaving"
        cover.animate().alpha(0f).setDuration(FADE_MILLISECONDS).withEndAction { root.removeView(cover) }.start()
    }

    fun showVideo(view: View, page: WebChromeClient.CustomViewCallback) {
        closeVideo()
        video = view
        videoPage = page
        view.setBackgroundColor(Color.BLACK)
        root.addView(view, FrameLayout.LayoutParams(MATCH_PARENT, MATCH_PARENT))
        readBars().hide(WindowInsetsCompat.Type.systemBars())
    }

    fun closeVideo(): Boolean {
        val shown = video ?: return false
        video = null
        root.removeView(shown)
        readBars().show(WindowInsetsCompat.Type.systemBars())
        videoPage?.onCustomViewHidden()
        videoPage = null
        return true
    }

    private fun readBars() = WindowCompat.getInsetsController(activity.window, root)

    private fun saveTheme(choice: String) {
        activity.getSharedPreferences(STORE_NAME, Context.MODE_PRIVATE).edit().putString(THEME_KEY, choice).apply()
        useSavedTheme(activity)
    }

    private fun openOwnPage(path: String) {
        val page = Uri.parse(config.url(path))
        if (path.startsWith("/") && config.isAppUrl(page)) openBrowser(page)
    }

    private fun createCover() = FrameLayout(activity).apply {
        setBackgroundColor(ContextCompat.getColor(activity, R.color.farm_background))
        isClickable = true
        val size = resources.getDimensionPixelSize(R.dimen.cover_mark)
        val mark = ImageView(activity).apply { setImageResource(R.drawable.cover_mark) }
        addView(mark, FrameLayout.LayoutParams(size, size, Gravity.CENTER))
    }

    companion object {
        private var lastLostTime = 0L

        fun readPage(state: Bundle?): Uri? = state?.getString(PAGE_KEY)?.let(Uri::parse)
    }
}
