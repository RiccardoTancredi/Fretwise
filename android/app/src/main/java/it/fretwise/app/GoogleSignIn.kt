package it.fretwise.app

import androidx.activity.ComponentActivity
import androidx.core.content.ContextCompat
import androidx.credentials.ClearCredentialStateRequest
import androidx.credentials.CredentialManager
import androidx.credentials.CredentialManagerCallback
import androidx.credentials.GetCredentialRequest
import androidx.credentials.GetCredentialResponse
import androidx.credentials.exceptions.ClearCredentialException
import androidx.credentials.exceptions.GetCredentialCancellationException
import androidx.credentials.exceptions.GetCredentialException
import com.google.android.libraries.identity.googleid.GetSignInWithGoogleOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential

/**
 * Google refuses its sign-in page inside apps, so the phone's own account window is used. It gives an ID
 * token made for the site; the page hands it to Firebase and gets the same account as on the web.
 */
class GoogleSignIn(private val activity: ComponentActivity) {
    private val manager = CredentialManager.create(activity)
    private val executor = ContextCompat.getMainExecutor(activity)

    fun start(done: (token: String?, error: String?) -> Unit) {
        val google = GetSignInWithGoogleOption.Builder(activity.getString(R.string.web_client_id)).build()
        val request = GetCredentialRequest.Builder().addCredentialOption(google).build()
        manager.getCredentialAsync(activity, request, null, executor,
            object : CredentialManagerCallback<GetCredentialResponse, GetCredentialException> {
                override fun onResult(result: GetCredentialResponse) {
                    val token = runCatching { GoogleIdTokenCredential.createFrom(result.credential.data).idToken }.getOrNull()
                    done(token, if (token == null) "no Google account came back" else null)
                }

                override fun onError(e: GetCredentialException) {
                    val why = e.message.orEmpty()
                    // Play services also reports a wrong setup as "cancelled", with a number in brackets
                    done(null, if (e is GetCredentialCancellationException && !why.startsWith("[")) CANCELLED else why.ifEmpty { e.type })
                }
            })
    }

    /** So the next sign-in asks which account again. */
    fun forget() = manager.clearCredentialStateAsync(ClearCredentialStateRequest(), null, executor,
        object : CredentialManagerCallback<Void?, ClearCredentialException> {
            override fun onResult(result: Void?) = Unit
            override fun onError(e: ClearCredentialException) = Unit
        })

    companion object { const val CANCELLED = "cancelled" }
}
