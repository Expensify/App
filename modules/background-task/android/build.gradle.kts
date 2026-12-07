import com.android.build.gradle.LibraryExtension
import com.facebook.react.ReactExtension

buildscript {
    // Buildscript is evaluated before everything else so we can't use getExtOrDefault
    fun getExtOrDefault(name: String): Any? =
        if (rootProject.extra.has(name)) rootProject.extra.get(name) else project.properties["<%- project.name -%>_$name"]

    repositories {
        google()
        mavenCentral()
    }

    dependencies {
        // noinspection DifferentKotlinGradleVersion
        classpath("org.jetbrains.kotlin:kotlin-gradle-plugin:${getExtOrDefault("kotlinVersion")}")
    }
}

fun getExtOrDefault(name: String): Any? =
    if (rootProject.extra.has(name)) rootProject.extra.get(name) else project.properties["<%- project.name -%>_$name"]

fun isNewArchitectureEnabled(): Boolean = rootProject.hasProperty("newArchEnabled") && rootProject.property("newArchEnabled") == "true"

apply(plugin = "com.android.library")
apply(plugin = "kotlin-android")

if (isNewArchitectureEnabled()) {
    apply(plugin = "com.facebook.react")
}

fun getExtOrIntegerDefault(name: String): Int =
    if (rootProject.extra.has(name)) {
        (rootProject.extra.get(name) as Number).toInt()
    } else {
        project.properties["ReactNativeBackgroundTask_$name"].toString().toInt()
    }

configure<LibraryExtension> {
    namespace = "com.expensify.reactnativebackgroundtask"

    compileSdk = getExtOrIntegerDefault("compileSdkVersion")

    defaultConfig.apply {
        minSdk = getExtOrIntegerDefault("minSdkVersion")
        targetSdkVersion(getExtOrIntegerDefault("targetSdkVersion"))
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

repositories {
    mavenCentral()
    google()
}

val kotlinVersion = getExtOrDefault("kotlinVersion")

dependencies {
    //noinspection GradleDynamicVersion
    "implementation"("com.facebook.react:react-android")
    "implementation"("org.jetbrains.kotlin:kotlin-stdlib:$kotlinVersion")
}

if (isNewArchitectureEnabled()) {
    configure<ReactExtension> {
        jsRootDir = file("../src/")
        libraryName = "ReactNativeBackgroundTask"
        codegenJavaPackageName = "com.expensify.reactnativebackgroundtask"
    }
}
