package com.elevra.app

import android.util.Base64
import com.elevra.app.specs.NativeCaptureFileSpec
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import java.io.File

/**
 * The identity check's selfie video must not stay on the phone. The camera can only record into a
 * cache file, so it is read into memory and deleted at once; [purge] removes any left by a crash.
 */
class CaptureFileModule(context: ReactApplicationContext) : NativeCaptureFileSpec(context) {

  private fun isCapture(file: File) =
    file.name.startsWith("VisionCamera_") &&
      file.canonicalFile.parentFile == reactApplicationContext.cacheDir.canonicalFile

  override fun take(path: String, promise: Promise) {
    val file = File(path.removePrefix("file://"))
    if (!isCapture(file) || !file.exists()) {
      promise.reject("E_CAPTURE", "The recording could not be read.")
      return
    }
    try {
      promise.resolve(Base64.encodeToString(file.readBytes(), Base64.NO_WRAP))
    } catch (error: Exception) {
      promise.reject("E_CAPTURE", "The recording could not be read.", error)
    } finally {
      file.delete()
    }
  }

  override fun purge() {
    reactApplicationContext.cacheDir.listFiles()?.filter(::isCapture)?.forEach { it.delete() }
  }
}
