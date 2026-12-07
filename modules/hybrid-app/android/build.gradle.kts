import com.android.build.gradle.LibraryExtension
import com.facebook.react.ReactExtension

buildscript {
    fun getExtOrDefault(name: String): Any? =
        if (rootProject.extra.has(name)) rootProject.extra.get(name) else project.properties["ReactNativeHybridApp_$name"]

    repositories {
        google()
        mavenCentral()
    }

    dependencies {
        // noinspection DifferentKotlinGradleVersion
        classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:${getExtOrDefault("kotlinVersion")}")
    }
}

apply(plugin = "com.android.library")
apply(plugin = "kotlin-android")
apply(plugin = "com.facebook.react")

fun getExtOrDefault(name: String): Any? =
    if (rootProject.extra.has(name)) rootProject.extra.get(name) else project.properties["ReactNativeHybridApp_$name"]

fun getExtOrIntegerDefault(name: String): Int =
    if (rootProject.extra.has(name)) {
        (rootProject.extra.get(name) as Number).toInt()
    } else {
        project.properties["ReactNativeHybridApp_$name"].toString().toInt()
    }

configure<LibraryExtension> {
    namespace = "com.expensify.reactnativehybridapp"

    compileSdk = getExtOrIntegerDefault("compileSdkVersion")

    defaultConfig.apply {
        minSdk = getExtOrIntegerDefault("minSdkVersion")
        targetSdkVersion(getExtOrIntegerDefault("targetSdkVersion"))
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

repositories {
    mavenCentral()
    google()
}

val kotlinVersion = getExtOrDefault("kotlinVersion")

dependencies {
    "implementation"("com.facebook.react:react-android")
    "implementation"("org.jetbrains.kotlin:kotlin-stdlib:$kotlinVersion")
}

configure<ReactExtension> {
    jsRootDir = file("../src/")
    libraryName = "ReactNativeHybridApp"
    codegenJavaPackageName = "com.expensify.reactnativehybridapp"
}
