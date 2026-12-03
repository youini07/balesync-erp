plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

// GitHub Actions 입력값 또는 환경변수에서 BaleSync 웹 주소를 자동 주입합니다.
val defaultServerUrl: String = (
    project.findProperty("BALESYNC_SERVER_URL") as String?
        ?: System.getenv("BALESYNC_SERVER_URL")
        ?: "https://superb-manifestation-production-d9b831be.up.railway.app"
).trim().trimEnd('/')

val appVersionNameProp: String = (
    project.findProperty("BALESYNC_VERSION_NAME") as String?
        ?: System.getenv("BALESYNC_VERSION_NAME")
        ?: "1.0.0"
).trim()

val appVersionCodeProp: Int = (
    (project.findProperty("BALESYNC_VERSION_CODE") as String?)?.toIntOrNull()
        ?: System.getenv("BALESYNC_VERSION_CODE")?.toIntOrNull()
        ?: 1
)

android {
    namespace = "com.balesync.field"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.balesync.field"
        minSdk = 26
        targetSdk = 34
        versionCode = appVersionCodeProp
        versionName = appVersionNameProp

        buildConfigField("String", "DEFAULT_SERVER_URL", "\"$defaultServerUrl\"")
    }

    signingConfigs {
        create("release") {
            val keystorePath = System.getenv("ANDROID_KEYSTORE_PATH")
            if (!keystorePath.isNullOrBlank()) {
                storeFile = file(keystorePath)
                storePassword = System.getenv("ANDROID_KEYSTORE_PASSWORD") ?: "balesync1234"
                keyAlias = System.getenv("ANDROID_KEY_ALIAS") ?: "balesync"
                keyPassword = System.getenv("ANDROID_KEY_PASSWORD") ?: "balesync1234"
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            isShrinkResources = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
            val keystorePath = System.getenv("ANDROID_KEYSTORE_PATH")
            if (!keystorePath.isNullOrBlank()) {
                signingConfig = signingConfigs.getByName("release")
            }
        }
        debug {
            applicationIdSuffix = ""
        }
    }

    buildFeatures {
        buildConfig = true
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.webkit:webkit:1.11.0")
}
