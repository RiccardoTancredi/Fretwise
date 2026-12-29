package it.fretwise.app

import android.annotation.SuppressLint
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

/** The daily reminder. The same job that notifies the browsers sends it, so what was practised on another device counts. */
object Reminders {
    private const val CHANNEL = "daily"
    private const val DAILY = 1
    private const val TEST = 2

    fun allowed(context: Context) = NotificationManagerCompat.from(context).areNotificationsEnabled()

    /** This phone's address for the reminders. */
    fun token(context: Context, done: (token: String?, error: String?) -> Unit) {
        if (FirebaseApp.getApps(context).isEmpty()) return done(null, "this build isn’t registered in Firebase yet")
        FirebaseMessaging.getInstance().token.addOnCompleteListener {
            if (it.isSuccessful) done(it.result, null) else done(null, it.exception?.message ?: "no answer from Google")
        }
    }

    fun show(context: Context, title: String, body: String) = post(context, DAILY, title, body)

    fun test(context: Context) = post(context, TEST, context.getString(R.string.app_name), context.getString(R.string.reminder_test))

    @SuppressLint("MissingPermission") // allowed() is the check
    private fun post(context: Context, id: Int, title: String, body: String): Boolean {
        if (!allowed(context)) return false
        context.getSystemService(NotificationManager::class.java).createNotificationChannel(
            NotificationChannel(CHANNEL, context.getString(R.string.reminder_channel), NotificationManager.IMPORTANCE_DEFAULT))
        val open = PendingIntent.getActivity(context, 0,
            Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_IMMUTABLE)
        NotificationManagerCompat.from(context).notify(id, NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_notification)
            .setColor(context.getColor(R.color.brand))
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(NotificationCompat.BigTextStyle().bigText(body))
            .setContentIntent(open)
            .setAutoCancel(true)
            .build())
        return true
    }
}

class ReminderService : FirebaseMessagingService() {
    override fun onMessageReceived(message: RemoteMessage) {
        Reminders.show(this, message.data["title"] ?: getString(R.string.app_name), message.data["body"].orEmpty())
    }
}
