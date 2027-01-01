import com.android.build.gradle.LibraryExtension
import com.facebook.react.ReactExtension

apply(plugin = "com.android.library")
apply(plugin = "kotlin-android")
apply(plugin = "com.facebook.react")

fun getRootInt(name: String): Int = (rootProject.extra[name] as Number).toInt()

configure<LibraryExtension> {
    namespace = "com.expensify.reactnativehybridapp"

    compileSdk = getRootInt("compileSdkVersion")

    defaultConfig.apply {
        minSdk = getRootInt("minSdkVersion")
        targetSdkVersion(getRootInt("targetSdkVersion"))
        buildConfigField("boolean", "IS_NEW_ARCHITECTURE_ENABLED", "true")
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
            java.srcDirs("generated/java", "generated/jni")
        }
    }
}

dependencies {
    "implementation"("com.facebook.react:react-android")
}

configure<ReactExtension> {
    jsRootDir = file("../src/")
    libraryName = "ReactNativeHybridApp"
    codegenJavaPackageName = "com.expensify.reactnativehybridapp"
}
