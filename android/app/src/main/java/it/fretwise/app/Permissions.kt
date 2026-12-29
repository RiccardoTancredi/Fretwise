package it.fretwise.app

import android.content.pm.PackageManager
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat

/** Asks for one permission at a time, only when a feature needs it. Create it before the activity starts. */
class Permissions(private val activity: ComponentActivity) {
    private var waiting: ((Boolean) -> Unit)? = null
    private val launcher = activity.registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        waiting.also { waiting = null }?.invoke(granted)
    }

    fun ask(permission: String, then: (Boolean) -> Unit) {
        if (ContextCompat.checkSelfPermission(activity, permission) == PackageManager.PERMISSION_GRANTED) return then(true)
        if (waiting != null) return then(false)
        waiting = then
        launcher.launch(permission)
    }
}
