plugins {
  id("com.android.application")
  id("kotlin-android")
  id("dev.flutter.flutter-gradle-plugin")
}

android {
  namespace = "com.elpuerto.nfctransporte.validator"
  compileSdk = 35
  ndkVersion = flutter.ndkVersion

  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
    isCoreLibraryDesugaringEnabled = true
  }
  kotlinOptions { jvmTarget = "17" }

  defaultConfig {
    applicationId = "com.elpuerto.nfctransporte.validator"
    minSdk = 26      // Android 8.0 — Device Owner Mode estable desde aquí
    targetSdk = 35
    versionCode = flutter.versionCode
    versionName = flutter.versionName
  }

  buildTypes {
    release {
      // El validador SIEMPRE va firmado en producción; sin keystore = debug
      signingConfig = signingConfigs.getByName("debug")
      isMinifyEnabled = false  // sin minify para facilitar troubleshooting en bus
    }
  }
}

flutter {
  source = "../.."
}

dependencies {
  coreLibraryDesugaring("com.android.tools:desugar_jdk_libs:2.1.4")
}
