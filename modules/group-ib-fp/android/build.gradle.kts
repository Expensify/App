import com.android.build.gradle.LibraryExtension
import com.facebook.react.ReactExtension

fun isNewArchitectureEnabled(): Boolean = rootProject.hasProperty("newArchEnabled") && rootProject.property("newArchEnabled") == "true"

apply(plugin = "com.android.library")

if (isNewArchitectureEnabled()) {
    apply(plugin = "com.facebook.react")
}

fun getExtOrIntegerDefault(name: String): Int =
    if (rootProject.extra.has(name)) {
        (rootProject.extra.get(name) as Number).toInt()
    } else {
        project.properties["ModuleFhpIos_$name"].toString().toInt()
    }

configure<LibraryExtension> {
    compileSdk = getExtOrIntegerDefault("compileSdkVersion")

    defaultConfig.apply {
        minSdk = getExtOrIntegerDefault("minSdkVersion")
        targetSdkVersion(getExtOrIntegerDefault("targetSdkVersion"))
        buildConfigField("boolean", "IS_NEW_ARCHITECTURE_ENABLED", isNewArchitectureEnabled().toString())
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
}

repositories {
    mavenCentral()
    google()

    var found = false
    val androidSourcesName = "React Native sources"

    val defaultDir = if (rootProject.extra.has("reactNativeAndroidRoot")) {
        rootProject.extra.get("reactNativeAndroidRoot") as File
    } else {
        File(projectDir, "/../../../node_modules/react-native/android")
    }

    if (defaultDir.exists()) {
        maven {
            url = uri(defaultDir.toString())
            name = androidSourcesName
        }

        logger.info(":${project.name}:reactNativeAndroidRoot ${defaultDir.canonicalPath}")
        found = true
    } else {
        var parentDir = rootProject.projectDir

        for (i in 1..5) {
            if (found) break
            parentDir = parentDir.parentFile

            val androidSourcesDir = File(parentDir, "node_modules/react-native")
            val androidPrebuiltBinaryDir = File(parentDir, "node_modules/react-native/android")

            if (androidPrebuiltBinaryDir.exists()) {
                maven {
                    url = uri(androidPrebuiltBinaryDir.toString())
                    name = androidSourcesName
                }

                logger.info(":${project.name}:reactNativeAndroidRoot ${androidPrebuiltBinaryDir.canonicalPath}")
                found = true
            } else if (androidSourcesDir.exists()) {
                maven {
                    url = uri(androidSourcesDir.toString())
                    name = androidSourcesName
                }

                logger.info(":${project.name}:reactNativeAndroidRoot ${androidSourcesDir.canonicalPath}")
                found = true
            }
        }
    }

    if (!found) {
        throw GradleException(
            "${project.name}: unable to locate React Native android sources. " +
                "Ensure you have you installed React Native as a dependency in your project and try again.",
        )
    }
}

dependencies {
    //noinspection GradleDynamicVersion
    "implementation"("com.facebook.react:react-native:+")
    "implementation"(project(":gibsdk"))
    "implementation"(project(":package"))
    // From node_modules
}

if (isNewArchitectureEnabled()) {
    configure<ReactExtension> {
        jsRootDir = file("../src/")
        libraryName.set("ModuleFhpIos")
        codegenJavaPackageName = "com.group_ib.react"
    }
}
