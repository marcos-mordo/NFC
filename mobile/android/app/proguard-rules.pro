# Keep Flutter / Stripe (referenciados vía reflection)
-keep class io.flutter.app.** { *; }
-keep class io.flutter.plugin.** { *; }
-keep class io.flutter.util.** { *; }
-keep class io.flutter.view.** { *; }
-keep class io.flutter.** { *; }
-keep class io.flutter.plugins.** { *; }
-keep class com.stripe.android.** { *; }

# Keep HCE Service (Android lo carga por nombre)
-keep class com.elpuerto.nfctransporte.HceCardService { *; }
-keep class com.elpuerto.nfctransporte.MainActivity { *; }

# OkHttp interno de Stripe
-dontwarn okio.**
-dontwarn javax.annotation.**
