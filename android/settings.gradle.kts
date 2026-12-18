import com.facebook.react.ReactSettingsExtension
import expo.modules.plugin.ExpoAutolinkingSettingsExtension

pluginManagement {
    includeBuild("../node_modules/@react-native/gradle-plugin")
    includeBuild("../node_modules/expo-modules-autolinking/android/expo-gradle-plugin")
}
plugins {
    id("com.facebook.react.settings")
    id("expo-autolinking-settings")
}
apply(from = "$rootDir/../scripts/artifacts-utils/android/PatchedArtifactsSettings.settings.gradle.kts")

// Build scripts cannot reach the settings extensions, so hand the patched artifacts config over through the Gradle object.
val patchedArtifacts = extensions.getByName("patchedArtifacts")
gradle.extra["patchedArtifacts"] = patchedArtifacts

extensions.configure<ReactSettingsExtension> { autolinkLibrariesFromCommand(listOf("npx", "rock", "config", "-p", "android")) }
rootProject.name = "NewExpensify"
include(":react-native-webview")
project(":react-native-webview").projectDir = File(rootProject.projectDir, "../node_modules/react-native-webview/android")
include(":react-native-image-size")
project(":react-native-image-size").projectDir = File(rootProject.projectDir, "../node_modules/react-native-image-size/android")
include(":react-native-config")
project(":react-native-config").projectDir = File(rootProject.projectDir, "../node_modules/react-native-config/android")
include(":react-native-plaid-link-sdk")
project(":react-native-plaid-link-sdk").projectDir = File(rootProject.projectDir, "../node_modules/react-native-plaid-link-sdk/android")
include(":app")
includeBuild("../node_modules/@react-native/gradle-plugin")

include(":gibsdk")
project(":gibsdk").projectDir = File(rootProject.projectDir, "../node_modules/group-ib-fp/android/gibsdk")
include(":package")
project(":package").projectDir = File(rootProject.projectDir, "../node_modules/group-ib-fp/android/package")

if (patchedArtifacts.withGroovyBuilder { getProperty("buildFromSource") } == true) {
    includeBuild("../node_modules/react-native") {
        dependencySubstitution {
            substitute(module("com.facebook.react:react-android")).using(project(":packages:react-native:ReactAndroid"))
            substitute(module("com.facebook.react:react-native")).using(project(":packages:react-native:ReactAndroid"))
            substitute(module("com.facebook.react:hermes-android")).using(project(":packages:react-native:ReactAndroid:hermes-engine"))
            substitute(module("com.facebook.react:hermes-engine")).using(project(":packages:react-native:ReactAndroid:hermes-engine"))
        }
    }
}

extensions.configure<ExpoAutolinkingSettingsExtension> {
    projectRoot = file("../")
    searchPaths = listOf("node_modules")
    useExpoModules()
}
