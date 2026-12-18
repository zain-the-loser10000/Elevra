package com.elevra.app

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.media.AudioAttributes
import android.net.Uri
import android.os.Build
import android.provider.Settings

/**
 * The channels the server's pushes name (server notification.service.js). Android takes a
 * notification's tune from its channel, and a channel's tune cannot change once it exists.
 * Sounds are referenced by name, since resource ids move between builds.
 */
fun createNotificationChannels(context: Context) {
  if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return

  fun tune(name: String) = Uri.parse("android.resource://${context.packageName}/raw/$name")
  val attributes =
    AudioAttributes.Builder()
      .setUsage(AudioAttributes.USAGE_NOTIFICATION)
      .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
      .build()

  fun channel(id: String, name: String, sound: Uri?) =
    NotificationChannel(id, name, NotificationManager.IMPORTANCE_HIGH).apply {
      setSound(sound, attributes)
      enableVibration(true)
    }

  val habits =
    mapOf("toing" to "Toing", "ting_tong_ting" to "Ting tong ting", "ting_tong" to "Ting tong", "ding" to "Ding")
      .map { (file, label) -> channel("habit_reminders_$file", "Habit reminders: $label", tune(file)) }

  context
    .getSystemService(NotificationManager::class.java)
    .createNotificationChannels(
      habits +
        channel("habit_reminders_silent", "Habit reminders: Silent", null) +
        channel("goal_reminders", "Goal reminders", tune("goal_chime")) +
        channel("billing_reminders", "Plan and billing", Settings.System.DEFAULT_NOTIFICATION_URI),
    )
}
