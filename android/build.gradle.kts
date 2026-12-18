import com.android.build.gradle.LibraryExtension

// Top-level build file where you can add configuration options common to all sub-projects/modules.
buildscript {
    val kotlinVersion = "2.1.20"
    extra.apply {
        set("buildToolsVersion", "37.0.0")
        set("minSdkVersion", 24)
        set("compileSdkVersion", 37)
        set("targetSdkVersion", 36)
        set("ndkVersion", "27.1.12297006")

        set("androidXCore", "1.0.2")
        set("multiDexEnabled", true)
        set("googlePlayServicesVersion", "17.0.0")
        set("kotlinVersion", kotlinVersion)

        // This property configures the type of Mapbox SDK used by the @rnmapbox/maps library.
        // "mapbox" indicates the usage of the Mapbox SDK.
        set("RNMapboxMapsImpl", "mapbox")
        set("reactNativeIncludedBuild", gradle.includedBuilds.find { it.name == "react-native" })
        // This is our custom extension that scripts/artifacts-utils/android/PatchedArtifactsSettings.settings.gradle.kts sets up
        // It enables us to use custom artifacts of patched react-native
        set("patchedArtifactsConfig", gradle.extra["patchedArtifacts"])
    }
    repositories {
        google()
        mavenCentral()
        maven { url = uri("https://maven.fullstory.com") }
    }
    dependencies {
        classpath("com.android.tools.build:gradle")
        classpath("com.facebook.react:react-native-gradle-plugin")
        classpath("com.google.gms:google-services:4.3.4")
        // Fullstory integration
        classpath("com.fullstory:gradle-plugin-local:1.76.0")

        // NOTE: Do not place your application dependencies here; they belong
        // in the individual module build.gradle.kts files
        classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:$kotlinVersion")
    }
}

val reactNativeIncludedBuild = extra["reactNativeIncludedBuild"] as IncludedBuild?
val patchedArtifactsConfig = extra["patchedArtifactsConfig"]!!

fun getPatchedArtifactsProperty(name: String): Any? = patchedArtifactsConfig.withGroovyBuilder { getProperty(name) }

// RN088: unify ndkVersion. AGP 9 defaults libraries without their own ndkVersion to NDK 28.x, whose libc++ needs
// __cxa_init_primary_exception, while React Native (and this app) build with NDK 27.1 and ship that libc++_shared.so.
subprojects {
    plugins.withId("com.android.library") {
        extensions.configure<LibraryExtension> {
            ndkVersion = rootProject.extra["ndkVersion"] as String
        }
    }
}

allprojects {
    configurations.all {
        resolutionStrategy {
            force("org.xerial:sqlite-jdbc:3.34.0")

            eachDependency {
                if (requested.group == "org.bouncycastle") {
                    println(requested.module)
                    useTarget("org.bouncycastle:bcprov-jdk15to18:1.71")
                }
            }
        }
    }
    repositories {
        if (getPatchedArtifactsProperty("buildFromSource") != true) {
            maven {
                url = uri("https://maven.pkg.github.com/Expensify/App")

                credentials {
                    username = getPatchedArtifactsProperty("githubUsername") as String?
                    password = getPatchedArtifactsProperty("githubToken") as String?
                }
            }
        }
        maven {
            // All of React Native (JS, Obj-C sources, Android binaries) is installed from npm
            url = uri("$rootDir/../node_modules/react-native/android")
        }
        maven {
            // Mapbox SDK requires authentication to download from Mapbox's private Maven repository.
            url = uri("https://api.mapbox.com/downloads/v2/releases/maven")
            authentication {
                create<BasicAuthentication>("basic")
            }
            credentials {
                // 'mapbox' is the fixed username for Mapbox's Maven repository.
                username = "mapbox"

                // The value for password is read from the 'MAPBOX_DOWNLOADS_TOKEN' gradle property.
                // Run "npm run setup-mapbox-sdk" to set this property in «USER_HOME»/.gradle/gradle.properties

                // Example gradle.properties entry:
                // MAPBOX_DOWNLOADS_TOKEN=YOUR_SECRET_TOKEN_HERE
                password = project.properties["MAPBOX_DOWNLOADS_TOKEN"]?.toString() ?: ""
            }
        }
    }
}

apply(plugin = "com.facebook.react.rootproject")

tasks.register("buildReactNativeArtifacts") {
    if (reactNativeIncludedBuild != null) {
        // Package the AARs without starting lint in the included build, where the root lint exclusions do not apply.
        dependsOn(reactNativeIncludedBuild.task(":packages:react-native:ReactAndroid:assemble"))
    }
}

tasks.register("publishReactNativeArtifacts") {
    if (reactNativeIncludedBuild != null) {
        dependsOn(reactNativeIncludedBuild.task(":packages:react-native:ReactAndroid:publishReleasePublicationToMavenRepository"))
    }
}
