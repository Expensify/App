import groovy.json.JsonSlurper
import java.util.concurrent.TimeUnit

open class PatchedArtifactsConfig {
    var version: String? = null
    var packageName: String? = null
    var githubUsername: String? = null
    var githubToken: String? = null
    var buildFromSource: Boolean = true
}

val blue = "\u001B[34m"
val red = "\u001B[31m"
val reset = "\u001B[0m"

fun logLifecycle(message: String) = logger.lifecycle("$blue[PatchedArtifacts] $message$reset")

fun logError(message: String) = logger.error("$red[PatchedArtifacts] $message$reset")

// Returns buildFromSource, version, githubUsername and githubToken; if anything fails, react-native is built from source.
fun resolveArtifacts(newDotRootDir: String, isHybrid: Boolean): Map<*, *> {
    val command = listOf(
        "bun", "$newDotRootDir/scripts/artifacts-utils/resolve-artifacts.ts",
        "--platform=android", "--hybrid=$isHybrid", "--new-dot-root=$newDotRootDir",
    )
    return try {
        val process = ProcessBuilder(command).directory(File(newDotRootDir)).start()
        process.waitFor(120, TimeUnit.SECONDS)
        val output = process.inputStream.bufferedReader().readText().trim()
        val exitCode = process.exitValue()
        if (exitCode != 0) {
            logError("Artifacts resolver failed (exit $exitCode). Building react-native from source.")
            mapOf("buildFromSource" to true, "version" to null)
        } else {
            JsonSlurper().parseText(output) as Map<*, *>
        }
    } catch (e: Exception) {
        logError("Artifacts resolver error: $e. Building react-native from source.")
        mapOf("buildFromSource" to true, "version" to null)
    }
}

fun getNewDotRootDir(): String = "$rootDir/${providers.gradleProperty("newDotRoot").getOrElse("/..")}"

fun PatchedArtifactsConfig.resolve() {
    buildFromSource = providers.gradleProperty("patchedArtifacts.forceBuildFromSource").get() == "true"
    if (buildFromSource) {
        logLifecycle("Forcing build from source.")
        return
    }

    packageName = providers.gradleProperty("patchedArtifacts.packageName").get()

    val isHybrid = packageName == "react-hybrid"
    val resolution = resolveArtifacts(getNewDotRootDir(), isHybrid)
    version = resolution["version"] as String?
    buildFromSource = resolution["buildFromSource"] == true

    if (buildFromSource || version == null) {
        buildFromSource = true
        logError("No matching artifacts version found for $packageName. Building react-native from source.")
        return
    }

    // The resolver returns the credentials the Maven download needs alongside the version.
    githubUsername = resolution["githubUsername"] as String?
    githubToken = resolution["githubToken"] as String?
    logLifecycle("Using patched react-native artifacts: $packageName:$version")
}

val patchedArtifacts = extensions.create<PatchedArtifactsConfig>("patchedArtifacts").apply { resolve() }

// Kotlin scripts can't reference PatchedArtifactsConfig, so they read these plain values instead of the extension
gradle.extra["patchedArtifactsBuildFromSource"] = patchedArtifacts.buildFromSource
gradle.extra["patchedArtifactsPackageName"] = patchedArtifacts.packageName
gradle.extra["patchedArtifactsVersion"] = patchedArtifacts.version
gradle.extra["patchedArtifactsGithubUsername"] = patchedArtifacts.githubUsername
gradle.extra["patchedArtifactsGithubToken"] = patchedArtifacts.githubToken
