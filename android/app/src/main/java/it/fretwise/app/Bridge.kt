package it.fretwise.app

import android.Manifest
import android.net.Uri
import android.os.Build
import android.webkit.WebView
import androidx.activity.ComponentActivity
import androidx.webkit.JavaScriptReplyProxy
import androidx.webkit.WebMessageCompat
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import org.json.JSONArray
import org.json.JSONObject

/**
 * What the site can ask of the phone. It is the object `FretwiseNative` in the page, there only for the
 * site's own address. Questions are {id, do, …}, answers {id, …} or {id, error}; {event: "said", said} comes
 * unasked when a phrase ends. The other half is in web/native.js.
 */
class Bridge(
    private val activity: ComponentActivity,
    private val permissions: Permissions,
    private val onLook: (background: String, dark: Boolean) -> Unit,
) : WebViewCompat.WebMessageListener {
    private var page: JavaScriptReplyProxy? = null
    private val google by lazy { GoogleSignIn(activity) }
    private val voice = Voice(activity) { said -> page?.postMessage(JSONObject().put("event", "said").put("said", said).toString()) }

    fun attach(web: WebView, origin: String) {
        if (WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER))
            WebViewCompat.addWebMessageListener(web, NAME, setOf(origin), this)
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
            "hello" -> answer { put("version", BuildConfig.VERSION_NAME).put("reminders", Reminders.allowed(activity)) }

            "signIn" -> google.start { token, error -> if (token != null) answer { put("idToken", token) } else fail(error ?: "unknown") }
            "signOut" -> { google.forget(); answer() }

            // ask: the person has just turned reminders on, so the phone's own question may appear
            "reminderToken" -> {
                val go = { ok: Boolean ->
                    if (!ok || !Reminders.allowed(activity)) fail("blocked")
                    else Reminders.token(activity) { token, error -> if (token != null) answer { put("token", token) } else fail(error ?: "unknown") }
                }
                if (ask.optBoolean("ask") && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) permissions.ask(Manifest.permission.POST_NOTIFICATIONS, go)
                else go(true)
            }
            "testReminder" -> if (Reminders.test(activity)) answer() else fail("blocked")

            "voices" -> voice.choices(ask.optJSONArray("langs").strings()) { list ->
                answer { put("voices", JSONArray(list.map { JSONObject().put("id", it.id).put("lang", it.lang).put("country", it.country) })) }
            }
            "say" -> voice.say(ask.optString("said"), ask.optString("text"), ask.optString("lang"), ask.optString("voice").ifEmpty { null }, ask.optDouble("rate", 1.0).toFloat())
            "hush" -> voice.hush()

            "look" -> onLook(ask.optString("background"), ask.optBoolean("dark"))
            else -> fail("unknown question")
        }
    }

    private fun JSONArray?.strings(): Set<String> = if (this == null) emptySet() else (0 until length()).map(::optString).toSet()

    private companion object { const val NAME = "FretwiseNative" }
}
