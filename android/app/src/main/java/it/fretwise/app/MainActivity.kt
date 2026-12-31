package it.fretwise.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.webkit.GeolocationPermissions
import android.webkit.PermissionRequest
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.addCallback
import androidx.activity.enableEdgeToEdge
import androidx.core.content.edit
import androidx.core.graphics.toColorInt
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.doOnPreDraw
import androidx.core.view.isVisible
import androidx.core.view.updatePadding

/**
 * The site, full screen. It comes from the web, so an update there reaches the app by itself; after the first
 * visit its service worker keeps it on the phone and it opens offline too. [Bridge] gives it what a page can't do,
 * and [LastHome] fills the moment before it is there.
 */
class MainActivity : ComponentActivity() {
    private val site = Site(BuildConfig.SITE)
    private val permissions = Permissions(this)
    private val looks by lazy { getSharedPreferences("look", MODE_PRIVATE) }
    private lateinit var frame: FrameLayout
    private lateinit var offline: View
    private lateinit var bridge: Bridge
    private lateinit var lastHome: LastHome

    /** Null for the first moment, while the picture of the last home screen goes up. */
    internal var web: WebView? = null
        private set

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        offline = offlineView()
        frame = FrameLayout(this).apply {
            setBackgroundColor(getColor(R.color.page))
            addView(offline)
        }
        lastHome = LastHome(this, frame)
        bridge = Bridge(this, permissions, ::look, onHome = { web?.let(lastHome::replace) }, onPicture = { until -> web?.let { lastHome.keep(it, until) } })
        // the page stays clear of the status bar, the gesture bar, the notch and the keyboard
        ViewCompat.setOnApplyWindowInsetsListener(frame) { v, insets ->
            val i = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout() or WindowInsetsCompat.Type.ime())
            v.updatePadding(i.left, i.top, i.right, i.bottom)
            WindowInsetsCompat.CONSUMED
        }
        setContentView(frame)
        lastLook()
        // Back goes one screen up in the site, then leaves the app without closing it
        onBackPressedDispatcher.addCallback(this) { web?.takeIf { it.canGoBack() }?.goBack() ?: moveTaskToBack(true) }
        // starting the browser holds everything up for a while: the picture gets on the screen first
        if (lastHome.show()) afterFirstFrame(::openSite) else openSite()
    }

    /** Android shows the first frame only once this thread has said it is ready: a moment is left for that. */
    private fun afterFirstFrame(then: () -> Unit) = frame.doOnPreDraw {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) frame.viewTreeObserver.registerFrameCommitCallback { frame.postDelayed(then, 30) }
        frame.postDelayed(then, 300) // openSite works once, whichever comes first
    }

    private fun openSite() {
        if (isDestroyed || web != null) return
        val view = siteView()
        web = view
        bridge.attach(view, site.origin)
        frame.addView(view, 0)
        view.loadUrl(site.start)
    }

    override fun onResume() {
        super.onResume()
        web?.onResume()
    }

    override fun onPause() {
        web?.onPause()
        super.onPause()
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        web?.let { bridge.nightChanged(it, site.origin) }
    }

    override fun onDestroy() {
        bridge.close()
        web?.let {
            frame.removeView(it)
            it.destroy()
        }
        super.onDestroy()
    }

    /** The page's colours, for the strips behind the system bars. */
    private fun look(background: String, dark: Boolean) {
        frame.setBackgroundColor(runCatching { background.toColorInt() }.getOrNull() ?: return)
        WindowCompat.getInsetsController(window, frame).apply {
            isAppearanceLightStatusBars = !dark
            isAppearanceLightNavigationBars = !dark
        }
        looks.edit { putString("background", background).putBoolean("dark", dark).putBoolean("night", isNight) }
    }

    /** Until the page says its colours, those of the last visit, if the phone's dark mode hasn't changed since. */
    private fun lastLook() {
        val background = looks.getString("background", null) ?: return
        if (looks.getBoolean("night", false) == isNight) look(background, looks.getBoolean("dark", false))
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun siteView() = WebView(this).apply {
        setBackgroundColor(Color.TRANSPARENT)
        settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            mediaPlaybackRequiresUserGesture = false
            allowFileAccess = false
            allowContentAccess = false
        }
        webViewClient = Pages()
        webChromeClient = Asks()
    }

    private fun offlineView() = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        gravity = Gravity.CENTER
        val gap = (24 * resources.displayMetrics.density).toInt()
        setPadding(gap, gap, gap, gap)
        setBackgroundColor(getColor(R.color.page))
        isVisible = false
        addView(TextView(context).apply {
            setText(R.string.offline)
            setTextColor(getColor(R.color.ink))
            textSize = 17f
            gravity = Gravity.CENTER
        })
        addView(Button(context).apply {
            setText(R.string.retry)
            setOnClickListener { web?.loadUrl(site.start) }
        }, LinearLayout.LayoutParams(LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT).apply { topMargin = gap })
    }

    private inner class Pages : WebViewClient() {
        private var failed = false

        override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
            if (!request.isForMainFrame || site.opensInApp(request.url.toString(), view.url)) return false
            if (request.url.scheme == "https" || request.url.scheme == "http")
                runCatching { startActivity(Intent(Intent.ACTION_VIEW, request.url).addCategory(Intent.CATEGORY_BROWSABLE)) }
            return true
        }

        override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) { failed = false }

        override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
            if (request.isForMainFrame) failed = true
        }

        override fun onPageFinished(view: WebView, url: String) {
            offline.isVisible = failed
            if (failed) lastHome.clear()
        }

        /** The phone took back the page's memory: start it again instead of closing the app. */
        override fun onRenderProcessGone(view: WebView, detail: RenderProcessGoneDetail): Boolean {
            recreate()
            return true
        }
    }

    /** The microphone for the tuner and the rough location for the theme, for the site only. */
    private inner class Asks : WebChromeClient() {
        override fun onPermissionRequest(request: PermissionRequest) {
            val mic = PermissionRequest.RESOURCE_AUDIO_CAPTURE
            if (mic !in request.resources || !fromSite(request.origin)) return request.deny()
            permissions.ask(Manifest.permission.RECORD_AUDIO) { if (it) request.grant(arrayOf(mic)) else request.deny() }
        }

        override fun onGeolocationPermissionsShowPrompt(origin: String, callback: GeolocationPermissions.Callback) {
            if (!fromSite(Uri.parse(origin))) return callback.invoke(origin, false, false)
            permissions.ask(Manifest.permission.ACCESS_COARSE_LOCATION) { callback.invoke(origin, it, it) }
        }

        private fun fromSite(origin: Uri) = "${origin.scheme}://${origin.authority}" == site.origin
    }
}
