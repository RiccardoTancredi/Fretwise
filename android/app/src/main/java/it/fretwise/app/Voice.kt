package it.fretwise.app

import android.content.Context
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import java.util.Locale
import android.speech.tts.Voice as PhoneVoice

/** The phone's own voices: a page inside an app can't use them by itself. [onEnd] gets the id of each phrase said or cut short. */
class Voice(context: Context, private val onEnd: (String) -> Unit) {
    class Choice(val id: String, val lang: String, val country: String)

    private val main = Handler(Looper.getMainLooper())
    private var working: Boolean? = null
    private val waiting = mutableListOf<() -> Unit>()

    private val tts = TextToSpeech(context.applicationContext) { status ->
        main.post {
            working = status == TextToSpeech.SUCCESS
            waiting.toList().also { waiting.clear() }.forEach { it() }
        }
    }.apply {
        setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(id: String) = Unit
            override fun onDone(id: String) = end(id)
            override fun onStop(id: String, interrupted: Boolean) = end(id)
            override fun onError(id: String, code: Int) = end(id)

            @Deprecated("Replaced by the one with the code", ReplaceWith(""))
            override fun onError(id: String) = end(id)
        })
    }

    private fun end(id: String) { main.post { onEnd(id) } }

    /** The voices for these languages, the best first; the ones that need a connection come after. */
    fun choices(langs: Set<String>, then: (List<Choice>) -> Unit) = whenReady {
        val all = if (working == true) runCatching { tts.voices }.getOrNull().orEmpty() else emptySet()
        then(all.filter { it.locale.language in langs && TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED !in it.features.orEmpty() }
            .sortedWith(compareBy<PhoneVoice> { it.isNetworkConnectionRequired }.thenByDescending { it.quality }.thenBy { it.name })
            .map { Choice(it.name, it.locale.toLanguageTag(), it.locale.getDisplayCountry(Locale.ENGLISH)) })
    }

    fun say(id: String, text: String, lang: String, voice: String?, rate: Float) = whenReady {
        if (working != true) return@whenReady onEnd(id)
        val chosen = voice?.let { name -> runCatching { tts.voices }.getOrNull()?.find { it.name == name } }
        if (chosen != null) tts.voice = chosen else tts.language = Locale.forLanguageTag(lang)
        tts.setSpeechRate(rate)
        if (tts.speak(text, TextToSpeech.QUEUE_FLUSH, Bundle.EMPTY, id) != TextToSpeech.SUCCESS) onEnd(id)
    }

    fun hush() { if (working == true) tts.stop() }

    fun close() { waiting.clear(); tts.shutdown() }

    private fun whenReady(work: () -> Unit) { if (working == null) waiting += work else work() }
}
