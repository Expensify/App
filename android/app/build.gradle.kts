plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("com.facebook.react")
    id("fullstory")
}
apply(from = project(":react-native-config").projectDir.path + "/dotenv.gradle")

/* Fullstory settings */
fullstory {
    org("o-1WN56P-na1")
    enabledVariants("all")
    logcatLevel("debug")
    recordOnStart(false)
}

react {
    debuggableVariants = listOf("developmentDebug", "productionDebug")

    // Force `--minify true` for Repack. The RN gradle task hardcodes minifyEnabled=false when Hermes
    // is on, an assumption from the Metro era. Under Repack the SWC minifier does real dead-code
    // elimination and tree-shaking, and commander applies the last value passed.
    extraPackagerArgs = listOf("--minify", "true")

    autolinkLibrariesWithApp()
    // Added by install-expo-modules
    entryFile = file(
        ProcessBuilder("node", "-e", "require('expo/scripts/resolveAppEntry')", rootDir.absoluteFile.parentFile.absolutePath, "android", "absolute")
            .directory(rootDir)
            .start()
            .inputStream.bufferedReader().readText().trim(),
    )
    cliFile = file("../../node_modules/rock/dist/src/bin.js")
    bundleCommand = "bundle"
}

extra["envConfigFiles"] = mapOf(
    "productionDebug" to ".env.production",
    "productionRelease" to ".env.production",
    "adhocRelease" to ".env.adhoc",
    "developmentRelease" to ".env",
    "developmentDebug" to ".env",
)

/**
 * Set this to true to Run Proguard on Release builds to minify the Java bytecode.
 */
val enableProguardInReleaseBuilds = true

/**
 * The preferred build flavor of JavaScriptCore (JSC)
 *
 * For example, to use the international variant, you can use:
 * `val jscFlavor = "io.github.react-native-community:jsc-android-intl:2026004.+"`
 *
 * The international variant includes ICU i18n library and necessary data
 * allowing to use e.g. `Date.toLocaleString` and `String.localeCompare` that
 * give correct results when using with locales other than en-US. Note that
 * this variant is about 6MiB larger per architecture than default.
 */
val jscFlavor = "io.github.react-native-community:jsc-android:2026004.+"

val uploadStoreFile = property("MYAPP_UPLOAD_STORE_FILE") as String
val uploadKeyAlias = property("MYAPP_UPLOAD_KEY_ALIAS") as String

android {
    androidResources {
        noCompress += listOf("bundle")
    }

    ndkVersion = rootProject.extra["ndkVersion"] as String

    buildToolsVersion = rootProject.extra["buildToolsVersion"] as String
    compileSdkVersion(rootProject.extra["compileSdkVersion"] as Int)

    namespace = "com.expensify.chat"
    defaultConfig {
        applicationId = "com.expensify.chat"
        minSdkVersion(rootProject.extra["minSdkVersion"] as Int)
        targetSdkVersion(rootProject.extra["targetSdkVersion"] as Int)
        multiDexEnabled = rootProject.extra["multiDexEnabled"] as Boolean
        versionCode = 1009056301
        versionName = "9.5.63-1"
        // Supported language variants must be declared here to avoid from being removed during the compilation.
        // This also helps us to not include unnecessary language variants in the APK.
        resConfigs("en", "es")
    }

    flavorDimensions("default")
    productFlavors {
        // we need to define a production flavor but since it has default config, we can leave it empty
        create("production")
        create("adhoc") {
            applicationIdSuffix = ".adhoc"
            signingConfig = signingConfigs.getByName("debug")
            resValue("string", "build_config_package", "com.expensify.chat")
        }
        create("development") {
            applicationIdSuffix = ".dev"
            signingConfig = signingConfigs.getByName("debug")
            resValue("string", "build_config_package", "com.expensify.chat")
        }
    }

    signingConfigs {
        create("release") {
            storeFile = file(uploadStoreFile)
            storePassword = System.getenv("MYAPP_UPLOAD_STORE_PASSWORD")
            keyAlias = uploadKeyAlias
            keyPassword = System.getenv("MYAPP_UPLOAD_KEY_PASSWORD")
        }
        getByName("debug") {
            storeFile = file("debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
    }
    buildTypes {
        getByName("debug") {
            signingConfig = signingConfigs.getByName("debug")
        }
        getByName("release") {
            productFlavors.getByName("production").signingConfig = signingConfigs.getByName("release")
            isShrinkResources = enableProguardInReleaseBuilds
            isMinifyEnabled = enableProguardInReleaseBuilds
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")

            // buildTypes take precedence over productFlavors when it comes to the signing configuration,
            // so we need to manually set the signing config per flavor in release mode.
            signingConfig = null
            productFlavors.all {
                signingConfig = signingConfigs.getByName("release")
            }
        }
    }

    // Filter out unnecessary build variants
    variantFilter {
        if (name == "adhocDebug") {
            ignore = true
        }
    }
}

afterEvaluate {
    // As the App is building from source, we need to make sure hermesc is built before the JS bundle is created.
    // Otherwise the release version of the app will fail to build due to missing hermesc.
    val reactNativeIncludedBuild = rootProject.extra["reactNativeIncludedBuild"] as IncludedBuild?
    if (reactNativeIncludedBuild != null) {
        val hermesCTask = reactNativeIncludedBuild.task(":packages:react-native:ReactAndroid:hermes-engine:buildHermesC")
        android.applicationVariants.configureEach {
            if (buildType.name == "release" || buildType.name == "adhoc") {
                val variantName = name.replaceFirstChar { it.uppercaseChar() }
                val bundleTask = tasks.named("createBundle${variantName}JsAndAssets").orNull

                bundleTask?.dependsOn(hermesCTask)
            }
        }
    }

    // If we are not building from source, we need to substitute the react-native and react-android dependencies with our patched versions
    val patchedArtifactsConfig = rootProject.extra["patchedArtifactsConfig"]!!
    fun getPatchedArtifactsProperty(name: String): Any? = patchedArtifactsConfig.withGroovyBuilder { getProperty(name) }
    if (getPatchedArtifactsProperty("buildFromSource") != true) {
        val patchedArtifactsGroup = "com.expensify.${getPatchedArtifactsProperty("packageName")}"
        val patchedArtifactsVersion = getPatchedArtifactsProperty("version")
        rootProject.allprojects {
            configurations.all {
                resolutionStrategy {
                    dependencySubstitution {
                        substitute(module("com.facebook.react:react-native"))
                            .using(module("$patchedArtifactsGroup:react-android:$patchedArtifactsVersion"))
                        substitute(module("com.facebook.react:react-android"))
                            .using(module("$patchedArtifactsGroup:react-android:$patchedArtifactsVersion"))
                    }
                    force("$patchedArtifactsGroup:react-android:$patchedArtifactsVersion")
                }
            }
        }
    }
}

dependencies {
    // The version of react-native is set by the React Native Gradle Plugin
    implementation("com.facebook.react:react-android")

    if ((property("hermesEnabled") as String).toBoolean()) {
        implementation("com.facebook.react:hermes-android")
    } else {
        implementation(jscFlavor)
    }

    // Firebase libraries (using the Firebase BoM for consistency - see https://firebase.google.com/docs/android/learn-more#bom)
    implementation(platform("com.google.firebase:firebase-bom:29.0.3"))

    // GIF support
    implementation("com.facebook.fresco:fresco:3.4.0")
    implementation("com.facebook.fresco:animated-gif:3.4.0")

    // AndroidX support library
    implementation("androidx.legacy:legacy-support-core-utils:1.0.0")

    testImplementation("junit:junit:4.13.2")

    // Multi Dex Support: https://developer.android.com/studio/build/multidex#mdex-gradle
    implementation("androidx.multidex:multidex:2.0.1")

    // Plaid SDK
    implementation(project(":react-native-plaid-link-sdk"))

    // Fixes a version conflict between airship and react-native-plaid-link-sdk
    // This may be fixed by a newer version of the plaid SDK (not working as of 10.0.0)
    implementation("androidx.work:work-runtime-ktx:2.8.0")

    // This okhttp3 dependency prevents the app from crashing - See https://github.com/plaid/react-native-plaid-link-sdk/issues/74#issuecomment-648435002
    implementation("com.squareup.okhttp3:okhttp-urlconnection:4.+")

    implementation("androidx.lifecycle:lifecycle-viewmodel-ktx:2.4.0")
}

apply(plugin = "com.google.gms.google-services") // Google Play services Gradle plugin
