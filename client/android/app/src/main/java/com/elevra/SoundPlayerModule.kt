package com.elevra.app

import android.media.MediaPlayer
import com.elevra.app.specs.NativeSoundPlayerSpec
import com.facebook.react.bridge.ReactApplicationContext

/**
 * Plays a short sound from res/raw at media volume. The player is held until it finishes, since a
 * player nobody references can be collected mid-sound.
 */
class SoundPlayerModule(context: ReactApplicationContext) : NativeSoundPlayerSpec(context) {

  private val sounds =
    mapOf(
      "celebrate" to R.raw.celebrate,
      "goal_chime" to R.raw.goal_chime,
      "toing" to R.raw.toing,
      "ting_tong_ting" to R.raw.ting_tong_ting,
      "ting_tong" to R.raw.ting_tong,
      "ding" to R.raw.ding,
    )
  private var player: MediaPlayer? = null

  override fun play(name: String) {
    val id = sounds[name] ?: return
    player?.release()
    player = MediaPlayer.create(reactApplicationContext, id)?.apply {
      setOnCompletionListener {
        it.release()
        if (player === it) player = null
      }
      start()
    }
  }

  override fun invalidate() {
    player?.release()
    player = null
    super.invalidate()
  }
}
