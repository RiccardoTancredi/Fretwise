package it.fretwise.app

import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Intent
import android.graphics.Bitmap
import android.os.ParcelFileDescriptor
import android.os.SystemClock
import android.speech.tts.TextToSpeech
import android.util.Log
import android.view.InputDevice
import android.view.MotionEvent
import android.view.ViewGroup
import android.webkit.ServiceWorkerController
import android.widget.ImageView
import androidx.core.view.children
import androidx.lifecycle.Lifecycle
import androidx.test.core.app.ActivityScenario
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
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
            until("the dark page", "document.documentElement.dataset.theme === 'dark'")
            assertEquals("\"rgb(16, 21, 27)\"", js("getComputedStyle(document.body).backgroundColor"))
            // opened again while the phone is dark: known before the page's own scripts run
            js("window.__old = 1; location.reload()")
            until("the page again", "!window.__old && !!window.fretwiseApp")
            assertEquals("true", js("window.FretwiseNight"))
            assertEquals("\"dark\"", js("document.documentElement.dataset.theme"))
            picture("dark")
            // a choice made in the site comes first
            js("fretwiseApp.theme.set('light')")
            assertEquals("\"light\"", js("document.documentElement.dataset.theme"))
            js("fretwiseApp.theme.set('auto')")
            assertEquals("\"dark\"", js("document.documentElement.dataset.theme"))
        } finally {
            shell("cmd uimode night no")
        }
        until("the light page", "document.documentElement.dataset.theme === 'light'")
    }

    @Test fun theLastHomeScreenFillsTheWait() {
        val kept = File(phone.targetContext.noBackupFilesDir, "home.jpg")
        kept.delete()
        js("location.reload()")
        val end = System.currentTimeMillis() + 30_000
        while (!kept.exists() && System.currentTimeMillis() < end) Thread.sleep(200)
        assertTrue("no picture was kept", kept.exists())
        Thread.sleep(500)
        app.close()
        app = ActivityScenario.launch(MainActivity::class.java)
        app.onActivity { home ->
            val pictures = (home.window.decorView.findViewById<ViewGroup>(android.R.id.content).getChildAt(0) as ViewGroup).children.filterIsInstance<ImageView>()
            assertEquals("pictures over the page", 1, pictures.count())
            // a tap on it, before the page is there
            val guitar = pictures.first()
            for (action in listOf(MotionEvent.ACTION_DOWN, MotionEvent.ACTION_UP)) MotionEvent.obtain(0, 0, action, guitar.resources.displayMetrics.widthPixels / 2f, guitar.resources.displayMetrics.heightPixels * .45f, 0).let { guitar.dispatchTouchEvent(it); it.recycle() }
        }
        picture("waiting")
        until("the guitar section, from the early tap", "!!(history.state && history.state.fwSection)")
        app.onActivity { home -> assertEquals("pictures left", 0, (home.window.decorView.findViewById<ViewGroup>(android.R.id.content).getChildAt(0) as ViewGroup).children.count { it is ImageView }) }
    }

    @Test fun itOpensOffline() {
        until("the copy kept on the phone", "navigator.serviceWorker.controller !== null || (window.__r || (window.__r = 1, setTimeout(() => location.reload(), 4000)), false)")
        // cut off both the page and its service worker, then check that nothing gets through
        val worker = ServiceWorkerController.getInstance().serviceWorkerWebSettings
        try {
            app.onActivity { it.web!!.settings.blockNetworkLoads = true; worker.blockNetworkLoads = true }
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
        tap("[data-inst=guitar]") // a real tap: the browser skips screens that no finger opened
        until("the guitar section", "!!(history.state && history.state.fwSection)")
        picture("guitar")
        back()
        until("the home screen again", "!(history.state && history.state.fwSection)")
        assertEquals(Lifecycle.State.RESUMED, app.state)
        back()
        // a slow virtual phone may take a while to show its own home screen
        val end = System.currentTimeMillis() + 30_000
        while (app.state.isAtLeast(Lifecycle.State.RESUMED) && System.currentTimeMillis() < end) Thread.sleep(500)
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

    @Test fun theReminderRings() {
        val soon = java.time.LocalTime.now().plusHours(2).hour
        js("fwNative.tell('remind', {plan: {on: true, hour: $soon, day: '', items: [{name: 'Guitar', done: 0, goal: 1}], due: {}}})")
        Thread.sleep(1500)
        assertTrue("no alarm is set", output("dumpsys alarm").contains(Reminders.RING))
        phone.targetContext.sendBroadcast(Intent(phone.targetContext, ReminderReceiver::class.java).setAction(Reminders.RING))
        Thread.sleep(1500)
        val shown = phone.targetContext.getSystemService(NotificationManager::class.java).activeNotifications.map { it.notification.extras.getString("android.title") }
        assertTrue("shown: $shown", "Not done yet today" in shown)
        shell("cmd statusbar expand-notifications")
        picture("reminder")
        shell("cmd statusbar collapse")
        js("fwNative.tell('remind', {plan: {on: false, hour: 0, day: '', items: [], due: {}}})")
        Thread.sleep(1500)
        assertNull("the alarm is still set", PendingIntent.getBroadcast(phone.targetContext, 0,
            Intent(phone.targetContext, ReminderReceiver::class.java).setAction(Reminders.RING), PendingIntent.FLAG_NO_CREATE or PendingIntent.FLAG_IMMUTABLE))
    }

    private fun tap(selector: String) {
        val (x, y) = js("(() => { const r = document.querySelector('$selector').getBoundingClientRect(); return (r.x + r.width / 2) * devicePixelRatio + ',' + (r.y + r.height / 2) * devicePixelRatio })()")
            .trim('"').split(",").map { it.toFloat() }
        // given to the page itself, as a finger would: a warning of the phone's own can't get in the way
        val down = SystemClock.uptimeMillis()
        for ((action, after) in listOf(MotionEvent.ACTION_DOWN to 0L, MotionEvent.ACTION_UP to 80L)) {
            Thread.sleep(after)
            app.onActivity {
                val touch = MotionEvent.obtain(down, SystemClock.uptimeMillis(), action, x, y, 0).apply { source = InputDevice.SOURCE_TOUCHSCREEN }
                it.web!!.dispatchTouchEvent(touch)
                touch.recycle()
            }
        }
    }

    private fun output(command: String) =
        ParcelFileDescriptor.AutoCloseInputStream(phone.uiAutomation.executeShellCommand(command)).bufferedReader().use { it.readText() }

    private fun back() { app.onActivity { it.onBackPressedDispatcher.onBackPressed() } }

    private fun js(code: String): String {
        var out = ""
        val done = CountDownLatch(1)
        // the page starts a moment after the picture of the last home screen
        for (i in 0 until 100) { var there = false; app.onActivity { there = it.web != null }; if (there) break; Thread.sleep(50) }
        app.onActivity { it.web!!.evaluateJavascript(code) { v -> out = v.orEmpty(); done.countDown() } }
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
