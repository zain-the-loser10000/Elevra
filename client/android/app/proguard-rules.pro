# R8 rules for release builds, on top of the consumer rules React Native and the libraries bring.

# Keeps crash stack traces readable with the mapping file (upload mapping.txt to Play Console).
-keepattributes SourceFile,LineNumberTable,*Annotation*,Signature,InnerClasses,EnclosingMethod,Exceptions
-renamesourcefileattribute SourceFile

# --- App ---------------------------------------------------------------------------------------
# Native modules and packages are found by React Native by name / interface; the generated
# codegen specs are what they implement.
-keep class com.elevra.specs.** { *; }
-keep class * extends com.facebook.react.bridge.NativeModule { *; }
-keep class * implements com.facebook.react.ReactPackage { *; }
-keep class * extends com.facebook.react.BaseReactPackage { *; }

# --- React Native / Hermes ---------------------------------------------------------------------
-keep class com.facebook.proguard.annotations.** { *; }
-keep @com.facebook.proguard.annotations.DoNotStrip class * { *; }
-keepclassmembers class * {
    @com.facebook.proguard.annotations.DoNotStrip *;
    @com.facebook.proguard.annotations.DoNotStripAny *;
}
-keep class com.facebook.react.turbomodule.** { *; }
-keep class com.facebook.hermes.** { *; }
-keep class com.facebook.jni.** { *; }
-keepclassmembers class * {
    @com.facebook.react.uimanager.annotations.ReactProp <methods>;
    @com.facebook.react.uimanager.annotations.ReactPropGroup <methods>;
    @com.facebook.react.bridge.ReactMethod <methods>;
}

# --- Libraries reached through JNI / reflection ------------------------------------------------
# Nitro modules (camera, images, in-app purchases).
-keep class com.margelo.nitro.** { *; }
-keep class dev.hyo.** { *; }
-keep class com.android.billingclient.** { *; }

# Lottie, SVG, gesture handler, screens and Firebase ship their own consumer rules.

# --- Warnings from optional dependencies that are not bundled ----------------------------------
-dontwarn javax.annotation.**
-dontwarn org.codehaus.mojo.animal_sniffer.**
-dontwarn org.conscrypt.**
-dontwarn org.bouncycastle.**
-dontwarn org.openjsse.**
-dontwarn kotlin.Unit

# --- Smaller release ---------------------------------------------------------------------------
# Drop debug logging calls from release code.
-assumenosideeffects class android.util.Log {
    public static int v(...);
    public static int d(...);
}
