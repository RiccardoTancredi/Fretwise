import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
}

// The personal signing key comes from the GitHub secrets, never from the repository. It is always the
// same one, so each APK installs over the last and keeps its data.
val keyFile = System.getenv("KEYSTORE_FILE")?.let { file(it) }
val keyPass: String? = System.getenv("KEYSTORE_PASSWORD")
val canSign = keyFile?.isFile == true && !keyPass.isNullOrEmpty()
val run = System.getenv("GITHUB_RUN_NUMBER")?.toIntOrNull() ?: 1

android {
    namespace = "it.fretwise.app"
    compileSdk = 36

    defaultConfig {
        applicationId = "it.fretwise.app"
        minSdk = 26
        targetSdk = 36
        versionCode = run
        versionName = "1.0.$run"
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        buildConfigField("String", "SITE", "\"https://riccardotancredi.github.io/Fretwise/\"")
    }

    signingConfigs {
        if (canSign) create("personal") {
            storeFile = keyFile
            storeType = "pkcs12"
            storePassword = keyPass
            keyAlias = "fretwise"
            keyPassword = keyPass
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
            if (canSign) signingConfig = signingConfigs.getByName("personal")
        }
        debug {
            // the tests open the copy of the site built in the same run: -Psite=http://localhost:8765/
            (findProperty("site") as String?)?.let { buildConfigField("String", "SITE", "\"$it\"") }
        }
    }

    buildFeatures { buildConfig = true }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

kotlin {
    compilerOptions { jvmTarget.set(JvmTarget.JVM_17) }
}

dependencies {
    implementation(libs.activity)
    implementation(libs.core)
    implementation(libs.webkit)
    implementation(libs.credentials)
    implementation(libs.credentials.play)
    implementation(libs.googleid)
    testImplementation(libs.junit)
    testImplementation(libs.json)
    androidTestImplementation(libs.androidx.junit)
    androidTestImplementation(libs.androidx.runner)
    androidTestImplementation(libs.androidx.test.core)
}
