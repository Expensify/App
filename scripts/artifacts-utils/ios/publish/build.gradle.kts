plugins {
    `maven-publish`
}

fun getRequiredProperty(name: String): String = findProperty(name)?.toString()?.takeIf { it.isNotEmpty() } ?: error("$name property is required")

val artifactsDir = getRequiredProperty("artifactsDir")
val patchedVersion = getRequiredProperty("patchedVersion")
val patchesHash = getRequiredProperty("patchesHash")
val hermesVersion = getRequiredProperty("hermesVersion")
val packageName = getRequiredProperty("packageName")

configurations.maybeCreate("iosArtifacts")

fun addIosArtifact(classifierName: String) =
    artifacts.add("iosArtifacts", file("$artifactsDir/$classifierName.tar.gz")) {
        type = "tgz"
        extension = "tar.gz"
        classifier = classifierName
    }

val coreDebugArtifact = addIosArtifact("reactnative-core-debug")
val coreReleaseArtifact = addIosArtifact("reactnative-core-release")
val coreDsymDebugArtifact = addIosArtifact("reactnative-core-dSYM-debug")
val coreDsymReleaseArtifact = addIosArtifact("reactnative-core-dSYM-release")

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
