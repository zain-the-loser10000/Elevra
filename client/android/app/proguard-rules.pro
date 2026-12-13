# R8 rules for release builds, on top of the ones React Native and the libraries bring themselves.

# Keeps crash stack traces readable with the mapping file.
-keepattributes SourceFile,LineNumberTable,*Annotation*,Signature,InnerClasses,EnclosingMethod
-renamesourcefileattribute SourceFile

# The app's own native modules and their generated specs.
-keep class com.elevra.app.** { *; }

# React Native: what native code looks up by name.
-keep class com.facebook.proguard.annotations.** { *; }
-keep @com.facebook.proguard.annotations.DoNotStrip class * { *; }
-keepclassmembers class * {
    @com.facebook.proguard.annotations.DoNotStrip *;
}
-keep class com.facebook.react.turbomodule.** { *; }
-keep class com.facebook.hermes.** { *; }
-keep class com.facebook.jni.** { *; }

# Nitro modules (camera, images, in-app purchases) are reached through JNI.
-keep class com.margelo.nitro.** { *; }

# In-app purchases.
-keep class dev.hyo.** { *; }
-keep class com.android.billingclient.** { *; }
