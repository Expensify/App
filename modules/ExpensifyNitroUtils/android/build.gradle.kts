import com.android.build.gradle.LibraryExtension

fun reactNativeArchitectures(): List<String> {
    val value = rootProject.properties["reactNativeArchitectures"]?.toString()
    return if (!value.isNullOrEmpty()) value.split(",") else listOf("armeabi-v7a", "x86", "x86_64", "arm64-v8a")
}

fun isNewArchitectureEnabled(): Boolean = rootProject.hasProperty("newArchEnabled") && rootProject.property("newArchEnabled") == "true"

apply(plugin = "com.android.library")
apply(plugin = "org.jetbrains.kotlin.android")
apply(from = "../nitrogen/generated/android/ExpensifyNitroUtils+autolinking.gradle")

if (isNewArchitectureEnabled()) {
    apply(plugin = "com.facebook.react")
}

fun getExtOrDefault(name: String): Any? =
    if (rootProject.extra.has(name)) rootProject.extra.get(name) else project.properties["ExpensifyNitroUtils_$name"]

fun getExtOrIntegerDefault(name: String): Int =
    if (rootProject.extra.has(name)) {
        (rootProject.extra.get(name) as Number).toInt()
    } else {
        project.properties["ExpensifyNitroUtils_$name"].toString().toInt()
    }

configure<LibraryExtension> {
    namespace = "com.margelo.nitro.utils"
    ndkVersion = getExtOrDefault("ndkVersion") as String
    compileSdk = getExtOrIntegerDefault("compileSdkVersion")

    defaultConfig.apply {
        minSdk = getExtOrIntegerDefault("minSdkVersion")
        targetSdkVersion(getExtOrIntegerDefault("targetSdkVersion"))
        buildConfigField("boolean", "IS_NEW_ARCHITECTURE_ENABLED", isNewArchitectureEnabled().toString())
        consumerProguardFiles("proguard-rules.pro")

        externalNativeBuild {
            cmake {
                cppFlags("-O2 -frtti -fexceptions -Wall -fstack-protector-all")
                arguments("-DANDROID_STL=c++_shared")
                abiFilters(*reactNativeArchitectures().toTypedArray())
            }
        }
    }

    externalNativeBuild {
        cmake {
            path = file("CMakeLists.txt")
        }
    }

    packagingOptions {
        excludes.clear()
        excludes += setOf(
            "META-INF",
            "META-INF/**",
            "**/libc++_shared.so",
            "**/libfbjni.so",
            "**/libjsi.so",
            "**/libfolly_json.so",
            "**/libfolly_runtime.so",
            "**/libglog.so",
            "**/libhermes.so",
            "**/libhermes-executor-debug.so",
            "**/libhermes_executor.so",
            "**/libreactnativejni.so",
            "**/libturbomodulejsijni.so",
            "**/libreact_nativemodule_core.so",
            "**/libjscexecutor.so",
        )
    }

    buildFeatures {
        buildConfig = true
        prefab = true
    }

    buildTypes {
        getByName("release") {
            isMinifyEnabled = false
        }
    }

    lint {
        disable += "GradleCompatible"
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    sourceSets {
        getByName("main") {
            if (isNewArchitectureEnabled()) {
                // React Codegen files
                java.srcDirs(layout.buildDirectory.dir("generated/source/codegen/java").get().asFile)
            }
        }
    }
}

repositories {
    mavenCentral()
    google()
}

dependencies {
    // For < 0.71, this will be from the local maven repo
    // For > 0.71, this will be replaced by `com.facebook.react:react-android:$version` by react gradle plugin
    //noinspection GradleDynamicVersion
    "implementation"("com.facebook.react:react-native:+")

    // Add a dependency on NitroModules
    "implementation"(project(":react-native-nitro-modules"))

    // The receipt warp takes and returns nitro-image Images, the type VisionCamera hands out for snapshots and photos.
    "implementation"(project(":react-native-nitro-image"))

    "implementation"("com.microsoft.onnxruntime:onnxruntime-android:1.30.0")
    "implementation"("androidx.exifinterface:exifinterface:1.4.2")
    "testImplementation"("junit:junit:4.13.2")
}
