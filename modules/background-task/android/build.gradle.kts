import com.android.build.gradle.LibraryExtension
import com.facebook.react.ReactExtension

fun isNewArchitectureEnabled(): Boolean = rootProject.hasProperty("newArchEnabled") && rootProject.property("newArchEnabled") == "true"

apply(plugin = "com.android.library")
apply(plugin = "kotlin-android")

if (isNewArchitectureEnabled()) {
    apply(plugin = "com.facebook.react")
}

fun getRootInt(name: String): Int = (rootProject.extra[name] as Number).toInt()

configure<LibraryExtension> {
    namespace = "com.expensify.reactnativebackgroundtask"

    compileSdk = getRootInt("compileSdkVersion")

    defaultConfig.apply {
        minSdk = getRootInt("minSdkVersion")
        targetSdkVersion(getRootInt("targetSdkVersion"))
        buildConfigField("boolean", "IS_NEW_ARCHITECTURE_ENABLED", isNewArchitectureEnabled().toString())
    }

    buildFeatures {
        buildConfig = true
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
        sourceCompatibility = JavaVersion.VERSION_1_8
        targetCompatibility = JavaVersion.VERSION_1_8
    }

    sourceSets {
        getByName("main") {
            if (isNewArchitectureEnabled()) {
                java.srcDirs(
                    "src/newarch",
                    // Codegen specs
                    "generated/java",
                    "generated/jni",
                )
            } else {
                java.srcDirs("src/oldarch")
            }
        }
    }
}

dependencies {
    //noinspection GradleDynamicVersion
    "implementation"("com.facebook.react:react-android")
}

if (isNewArchitectureEnabled()) {
    configure<ReactExtension> {
        jsRootDir = file("../src/")
        libraryName = "ReactNativeBackgroundTask"
        codegenJavaPackageName = "com.expensify.reactnativebackgroundtask"
    }
}
