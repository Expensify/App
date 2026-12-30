import groovy.json.JsonSlurper

plugins {
    `maven-publish`
}

fun getRequiredProperty(name: String): String = findProperty(name)?.toString()?.takeIf { it.isNotEmpty() } ?: error("$name property is required")

val artifactsDir = getRequiredProperty("artifactsDir")
val patchedVersion = getRequiredProperty("patchedVersion")
val patchesHash = getRequiredProperty("patchesHash")
val hermesVersion = getRequiredProperty("hermesVersion")
val packageName = getRequiredProperty("packageName")
val archiveClassifiers = JsonSlurper().parse(file("../archiveClassifiers.json")) as Map<*, *>

fun getArchiveClassifier(kind: String, buildType: String): String = (archiveClassifiers[kind] as Map<*, *>)[buildType] as String

configurations.maybeCreate("iosArtifacts")

fun addIosArtifact(classifierName: String) =
    artifacts.add("iosArtifacts", file("$artifactsDir/$classifierName.tar.gz")) {
        type = "tgz"
        extension = "tar.gz"
        classifier = classifierName
    }

val coreDebugArtifact = addIosArtifact(getArchiveClassifier("frameworks", "debug"))
val coreReleaseArtifact = addIosArtifact(getArchiveClassifier("frameworks", "release"))
val coreDsymDebugArtifact = addIosArtifact(getArchiveClassifier("symbols", "debug"))
val coreDsymReleaseArtifact = addIosArtifact(getArchiveClassifier("symbols", "release"))

publishing {
    publications {
        create<MavenPublication>("release") {
            groupId = "com.expensify.$packageName"
            artifactId = "react-native-artifacts"
            version = patchedVersion

            artifact(coreDebugArtifact)
            artifact(coreReleaseArtifact)
            artifact(coreDsymDebugArtifact)
            artifact(coreDsymReleaseArtifact)

            pom {
                name = "react-native-artifacts"
                description = "Patched React Native iOS prebuilt artifacts for Expensify"
                url = "https://github.com/Expensify/App"

                properties = mapOf(
                    "patchesHash" to patchesHash,
                    "hermesVersion" to hermesVersion,
                )

                developers {
                    developer {
                        id = "expensify"
                        name = "Expensify"
                    }
                }

                licenses {
                    license {
                        name = "MIT License"
                        url = "https://github.com/facebook/react-native/blob/HEAD/LICENSE"
                        distribution = "repo"
                    }
                }
            }
        }
    }

    repositories {
        maven {
            url = uri("https://maven.pkg.github.com/Expensify/App")
            credentials {
                username = System.getenv("GH_PUBLISH_ACTOR")
                password = System.getenv("GH_PUBLISH_TOKEN")
            }
        }
    }
}
