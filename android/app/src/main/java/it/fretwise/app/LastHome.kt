package it.fretwise.app

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Rect
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.InputDevice
import android.view.MotionEvent
import android.view.PixelCopy
import android.view.View
import android.widget.FrameLayout
import android.widget.ImageView
import androidx.activity.ComponentActivity
import androidx.core.content.edit
import java.io.File
import kotlin.concurrent.thread

/**
 * The home screen as it was last seen, shown while the page starts: Android needs about a second to get a page
 * going inside an app. The live one then takes its place, and gets the tap made meanwhile, if any.
 */
class LastHome(private val activity: ComponentActivity, private val frame: FrameLayout) {
    private val file = File(activity.noBackupFilesDir, "home.jpg")
    private val facts by lazy { activity.getSharedPreferences("home", Context.MODE_PRIVATE) }
    private val main = Handler(Looper.getMainLooper())
    private var picture: ImageView? = null
    private var tap: Pair<Float, Float>? = null

    private val screen get() = activity.resources.displayMetrics.let { "${it.widthPixels}x${it.heightPixels}@${it.densityDpi}" }

    /** False when there is none, or it would look wrong now: another screen shape, or light instead of dark. */
    @SuppressLint("ClickableViewAccessibility") // it stands in for the page only for a moment
    fun show(): Boolean {
        val until = facts.getLong("until", 0)
        if (facts.getString("screen", null) != screen || facts.getBoolean("night", false) != activity.isNight || until in 1..System.currentTimeMillis()) return false
        val image = BitmapFactory.decodeFile(file.path) ?: return false
        picture = ImageView(activity).apply {
            scaleType = ImageView.ScaleType.MATRIX
            importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
            setImageBitmap(image)
            var start = 0f to 0f
            setOnTouchListener { _, e ->
                val slop = 12 * resources.displayMetrics.density
                if (e.actionMasked == MotionEvent.ACTION_DOWN) start = e.x to e.y
                if (e.actionMasked == MotionEvent.ACTION_UP && maxOf(kotlin.math.abs(e.x - start.first), kotlin.math.abs(e.y - start.second)) < slop) tap = e.x to e.y
                true
            }
        }
        frame.addView(picture)
        // whatever happens to the page, the picture doesn't stay
        main.postDelayed({ clear() }, 6000)
        return true
    }

    /** The live home screen is drawn. */
    fun replace(web: View) {
        val at = tap
        clear()
        if (at == null) return
        val down = SystemClock.uptimeMillis()
        fun touch(action: Int) = MotionEvent.obtain(down, SystemClock.uptimeMillis(), action, at.first, at.second, 0).let {
            it.source = InputDevice.SOURCE_TOUCHSCREEN
            web.dispatchTouchEvent(it)
            it.recycle()
        }
        touch(MotionEvent.ACTION_DOWN)
        main.postDelayed({ if (web.isAttachedToWindow) touch(MotionEvent.ACTION_UP) }, 60)
    }

    fun clear() {
        frame.removeView(picture ?: return)
        picture = null
        tap = null
    }

    /** Takes a new picture of the page. [until]: when its colours change by themselves (sunset, sunrise), or 0. */
    fun keep(web: View, until: Long) {
        if (picture != null || web.width == 0 || web.height == 0 || !web.isShown) return
        val corner = IntArray(2).also(web::getLocationInWindow)
        val image = Bitmap.createBitmap(web.width, web.height, Bitmap.Config.ARGB_8888)
        val shape = screen
        val night = activity.isNight
        val taken = { result: Int ->
            if (result == PixelCopy.SUCCESS) thread {
                runCatching {
                    val fresh = File(file.path + ".new")
                    fresh.outputStream().use { image.compress(Bitmap.CompressFormat.JPEG, 90, it) }
                    if (fresh.renameTo(file)) facts.edit { putString("screen", shape).putBoolean("night", night).putLong("until", until) }
                }
            }
        }
        // refused while the window isn't on the screen: then the last picture stays
        runCatching { PixelCopy.request(activity.window, Rect(corner[0], corner[1], corner[0] + web.width, corner[1] + web.height), image, taken, main) }
    }
}
