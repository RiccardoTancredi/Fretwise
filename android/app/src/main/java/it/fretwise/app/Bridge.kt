package it.fretwise.app

import android.Manifest
import android.content.res.Configuration
import android.net.Uri
import android.os.Build
import android.webkit.WebView
import androidx.activity.ComponentActivity
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.ScriptHandler
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONArray
import org.json.JSONObject

/**
 * What the site can ask of the phone. It is the object `FretwiseNative` in the page, there only for the
 * site's own address. Questions are {id, do, …}, answers {id, …} or {id, error}. Two things come unasked:
 * {event: "said", said} when a phrase ends and {event: "night", dark} when the phone's dark mode changes.
 * The other half is in web/native.js.
 */
class Bridge(
    private val activity: ComponentActivity,
    private val permissions: Permissions,
    private val onLook: (background: String, dark: Boolean) -> Unit,
    private val onHome: () -> Unit,
    private val onPicture: (until: Long) -> Unit,
) : WebViewCompat.WebMessageListener {
    private var page: JavaScriptReplyProxy? = null
    private var atStart: ScriptHandler? = null
    private val google by lazy { GoogleSignIn(activity) }
    private val voice = Voice(activity) { said -> page?.postMessage(JSONObject().put("event", "said").put("said", said).toString()) }

    fun attach(web: WebView, origin: String) {
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))
            WebViewCompat.addWebMessageListener(web, NAME, setOf(origin), this)
        nightAtStart(web, origin)
    }

    /** Dark mode went on or off while the app is open. */
    fun nightChanged(web: WebView, origin: String) {
        nightAtStart(web, origin)
        page?.postMessage(JSONObject().put("event", "night").put("dark", activity.isNight).toString())
    }

    /** The page knows it before it draws anything. Some phones don't pass their dark mode on to pages inside apps. */
    private fun nightAtStart(web: WebView, origin: String) {
        if (!WebViewFeature.isFeatureSupported(WebViewFeature.DOCUMENT_START_SCRIPT)) return
        atStart?.remove()
        atStart = WebViewCompat.addDocumentStartJavaScript(web, "window.FretwiseNight = ${activity.isNight}", setOf(origin))
    }

    fun close() {
        page = null
        voice.close()
    }

    override fun onPostMessage(view: WebView, message: WebMessageCompat, sourceOrigin: Uri, isMainFrame: Boolean, replyProxy: JavaScriptReplyProxy) {
        if (!isMainFrame) return
        val ask = runCatching { JSONObject(message.data.orEmpty()) }.getOrNull() ?: return
        page = replyProxy
        fun answer(fill: JSONObject.() -> Unit = {}) = replyProxy.postMessage(JSONObject().put("id", ask.optInt("id")).apply(fill).toString())
        fun fail(why: String) = answer { put("error", why) }

        when (ask.optString("do")) {
            "hello" -> answer { put("version", BuildConfig.VERSION_NAME).put("reminders", Reminders.allowed(activity)).put("dark", activity.isNight) }

            "signIn" -> google.start { token, error -> if (token != null) answer { put("idToken", token) } else fail(error ?: "unknown") }
            "signOut" -> { google.forget(); answer() }

            // the person has just turned reminders on, so the phone's own question may appear
            "allowReminders" -> {
                val then = { _: Boolean -> if (Reminders.allowed(activity)) answer() else fail("blocked") }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) permissions.ask(Manifest.permission.POST_NOTIFICATIONS, then) else then(true)
            }
            "remind" -> ask.optJSONObject("plan")?.let { Reminders.keep(activity.applicationContext, it.toString()) }
            "testReminder" -> if (Reminders.test(activity)) answer() else fail("blocked")

            "voices" -> voice.choices(ask.optJSONArray("langs").strings()) { list ->
                answer { put("voices", JSONArray(list.map { JSONObject().put("id", it.id).put("lang", it.lang).put("country", it.country) })) }
            }
            "say" -> voice.say(ask.optString("said"), ask.optString("text"), ask.optString("lang"), ask.optString("voice").ifEmpty { null }, ask.optDouble("rate", 1.0).toFloat())
            "hush" -> voice.hush()

            "look" -> onLook(ask.optString("background"), ask.optBoolean("dark"))
            // the home screen is drawn; and later, it is standing still and can be kept as a picture
            "home" -> onHome()
            "picture" -> onPicture(ask.optLong("until"))
            else -> fail("unknown question")
        }
    }

    private fun JSONArray?.strings(): Set<String> = if (this == null) emptySet() else (0 until length()).map(::optString).toSet()

    private companion object { const val NAME = "FretwiseNative" }
}

/** Whether the phone is in dark mode, as every other app sees it. */
val ComponentActivity.isNight get() = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK == Configuration.UI_MODE_NIGHT_YES
