package it.fretwise.app

import android.graphics.Bitmap
import android.speech.tts.TextToSpeech
import android.util.Log
import android.webkit.ServiceWorkerController
import androidx.lifecycle.Lifecycle
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit

/** The app on a real (virtual) phone, with the site built in the same run. */
@RunWith(AndroidJUnit4::class)
class AppTest {
    private val phone = InstrumentationRegistry.getInstrumentation()
    private lateinit var app: ActivityScenario<MainActivity>

    @Before fun open() {
        app = ActivityScenario.launch(MainActivity::class.java)
        until("the home screen", "!!window.fretwiseApp && !!document.querySelector('#acct button')")
    }

    @After fun close() = app.close()

    @Test fun theSiteTalksToThePhone() {
        until("the bridge", "!!window.fwNative && fwNative.version !== ''")
        assertEquals("true", js("fwNative.version.startsWith('1.0.')"))
        picture("home")
        // a question the app can't answer yet comes back as an error, not as silence
        js("window.__e=''; fwNative.ask('nothing').catch(e=>{ window.__e=e.message; })")
        until("an error for an unknown question", "window.__e === 'unknown question'")
    }

    @Test fun aPhraseIsSaidToTheEnd() {
        logPhoneVoices()
        js("window.__end=0; const u=new SpeechSynthesisUtterance('hola'); u.lang='es-ES'; u.onend=()=>{ window.__end=1; }; speechSynthesis.speak(u)")
        until("the end of the phrase", "window.__end === 1")
        Log.i("AppTest", "voices: " + js("speechSynthesis.getVoices().map(v=>v.name+' '+v.lang).join(', ')"))
    }

    @Test fun darkModeReachesThePage() {
        try {
            shell("cmd uimode night yes")
            until("the dark page", "matchMedia('(prefers-color-scheme: dark)').matches")
            assertEquals("\"rgb(16, 21, 27)\"", js("getComputedStyle(document.body).backgroundColor"))
            picture("dark")
        } finally {
            shell("cmd uimode night no")
        }
        until("the light page", "!matchMedia('(prefers-color-scheme: dark)').matches")
    }

    @Test fun itOpensOffline() {
        until("the copy kept on the phone", "navigator.serviceWorker.controller !== null || (window.__r || (window.__r = 1, setTimeout(() => location.reload(), 4000)), false)")
        // cut off both the page and its service worker, then check that nothing gets through
        val worker = ServiceWorkerController.getInstance().serviceWorkerWebSettings
        try {
            app.onActivity { it.web.settings.blockNetworkLoads = true; worker.blockNetworkLoads = true }
            js("window.__net = ''; fetch('sounds/piano/A1.mp3?' + Date.now()).then(() => { __net = 'through' }, () => { __net = 'cut' })")
            until("the network to be cut", "window.__net !== ''")
            assertEquals("\"cut\"", js("window.__net"))
            js("window.__old = 1; location.reload()")
            until("the page without a network", "!window.__old && !!window.fretwiseApp && !!document.querySelector('.pick')")
            js("document.querySelector('[data-inst=guitar]').click()")
            until("an exercise without a network", "!!(history.state && history.state.fwSection)")
            picture("offline")
        } finally {
            app.onActivity { worker.blockNetworkLoads = false }
        }
    }

    @Test fun theBackButtonGoesUpThenLeaves() {
        js("[...document.querySelectorAll('button')].find(b => b.offsetHeight > 0 && /Guitar/.test(b.innerText)).click()")
        until("the guitar section", "!!(history.state && history.state.fwSection)")
        picture("guitar")
        back()
        until("the home screen again", "!(history.state && history.state.fwSection)")
        assertEquals(Lifecycle.State.RESUMED, app.state)
        back()
        Thread.sleep(1500)
        assertTrue("still in front: ${app.state}", !app.state.isAtLeast(Lifecycle.State.RESUMED))
    }

    /** What this phone's speech engine offers, to understand a missing voice from the log. */
    private fun logPhoneVoices() {
        val ready = CountDownLatch(1)
        var status = -9
        val tts = TextToSpeech(phone.targetContext) { status = it; ready.countDown() }
        ready.await(20, TimeUnit.SECONDS)
        val all = runCatching { tts.voices }.getOrNull().orEmpty()
        Log.i("AppTest", "speech engine ${tts.defaultEngine}, status $status, ${all.size} voices")
        all.filter { it.locale.language in setOf("es", "fr", "ca", "it") }.take(12).forEach { Log.i("AppTest", "voice ${it.name} ${it.locale} network=${it.isNetworkConnectionRequired} ${it.features}") }
        Log.i("AppTest", "setLanguage es-ES: ${tts.setLanguage(java.util.Locale.forLanguageTag("es-ES"))}")
        tts.shutdown()
    }

    private fun back() { app.onActivity { it.onBackPressedDispatcher.onBackPressed() } }

    private fun js(code: String): String {
        var out = ""
        val done = CountDownLatch(1)
        app.onActivity { it.web.evaluateJavascript(code) { v -> out = v.orEmpty(); done.countDown() } }
        assertTrue("no answer from the page", done.await(20, TimeUnit.SECONDS))
        return out
    }

    private fun until(what: String, test: String) {
        val end = System.currentTimeMillis() + 60_000
        while (System.currentTimeMillis() < end) {
            if (js("(() => { try { return !!($test) } catch (e) { return false } })()") == "true") return
            Thread.sleep(250)
        }
        picture("failed")
        throw AssertionError("waited too long for $what")
    }

    private fun shell(command: String) = phone.uiAutomation.executeShellCommand(command).close()

    private fun picture(name: String) {
        Thread.sleep(1500)
        val folder = File(phone.targetContext.getExternalFilesDir(null), "pictures").apply { mkdirs() }
        File(folder, "$name.png").outputStream().use { phone.uiAutomation.takeScreenshot()?.compress(Bitmap.CompressFormat.PNG, 90, it) }
    }
}
