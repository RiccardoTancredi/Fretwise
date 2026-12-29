package it.fretwise.app

import android.annotation.SuppressLint
import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.edit
import java.time.LocalDate
import java.time.ZonedDateTime

/**
 * The daily reminder, rung by the phone itself: on time and without a connection. It knows what the site
 * told it the last time the app was open, so practice done since then on another device isn't counted.
 */
object Reminders {
    const val RING = "it.fretwise.app.RING"
    private const val CHANNEL = "daily"
    private const val DAILY = 1
    private const val TEST = 2

    private fun store(context: Context) = context.getSharedPreferences("reminders", Context.MODE_PRIVATE)
    private fun plan(context: Context) = store(context).getString("plan", null)?.let(Plan::from)

    fun allowed(context: Context) = NotificationManagerCompat.from(context).areNotificationsEnabled()

    fun keep(context: Context, plan: String) {
        store(context).edit { putString("plan", plan) }
        schedule(context)
    }

    /** Android may ring it some minutes late to save battery; ringing on the dot needs a permission not worth asking for. */
    fun schedule(context: Context) {
        val alarms = context.getSystemService(AlarmManager::class.java)
        val ring = PendingIntent.getBroadcast(context, 0, Intent(context, ReminderReceiver::class.java).setAction(RING),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val plan = plan(context)
        if (plan == null || !plan.on) {
            alarms.cancel(ring)
            return ring.cancel()
        }
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, plan.next(ZonedDateTime.now()).toInstant().toEpochMilli(), ring)
    }

    fun ring(context: Context) {
        val message = plan(context)?.takeIf { it.on }?.message(LocalDate.now()) ?: return
        post(context, DAILY, message.title, message.body)
    }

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

/** Rings the reminder and sets the next one. Alarms are lost when the phone restarts or the app updates, and move with the clock. */
class ReminderReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Reminders.RING) Reminders.ring(context)
        Reminders.schedule(context)
    }
}
