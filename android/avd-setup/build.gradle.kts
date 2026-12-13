plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
}

// この PC でビルドした MyDPC の APK だけを許可する。QR から信頼するハッシュを決めない。
val checksum = providers.gradleProperty("labChecksum").get()
require(Regex("[A-Za-z0-9_-]{43}").matches(checksum)) { "Expected base64url SHA-256" }
val port = providers.gradleProperty("labPort").orElse("3443").get().toInt()
require(port in 1024..65535)

android {
    namespace = "dev.mydpc.avdlab"
    compileSdk { version = release(37) { minorApiLevel = 1 } }
    defaultConfig {
        applicationId = "dev.mydpc.avdlab"
        minSdk = 36
        targetSdk = 36
        versionCode = 1
        versionName = "1"
        buildConfigField("String", "DPC_CHECKSUM", "\"$checksum\"")
        buildConfigField("int", "LAB_PORT", port.toString())
    }
    buildFeatures {
        buildConfig = true
        compose = true
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation(project(":ui"))
    implementation("com.google.zxing:core:3.5.3")
}
