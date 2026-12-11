# cspell:words cdxgen pousr AKIA SUBSPECS rpsych rjson xcframeworks bundletool xcarchive timespec cyclonedx
"""Build and compare a mobile SBOM from the dependency inputs actually used by CI."""

import base64
import hashlib
import json
import os
import plistlib
import re
import shutil
import subprocess
import sys
import time
import uuid
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import quote
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[2]
MOBILE = ROOT / "Mobile-Expensify"
SPEC = "1.6"
PRODUCT_REF = "expensify-hybridapp"
GIT_SHA = re.compile(r"[0-9a-f]{40}")
SENSITIVE = re.compile(r"(?i)gh[pousr]_[a-z0-9_]{20,}|github_pat_|sk\.[a-z0-9_-]{20,}|"
                       r"AKIA[A-Z0-9]{16}|ASIA[A-Z0-9]{16}|-----BEGIN [A-Z ]*PRIVATE KEY|"
                       r"https?://[^/\s]+@|[?&](?:token|access_token|signature|x-amz-signature)=")


def read_json(path):
    return json.loads(path.read_text())


def digest(path):
    with path.open("rb") as stream:
        return hash_stream(stream)


def hash_stream(stream):
    sha = hashlib.sha256()
    for chunk in iter(lambda: stream.read(1024 * 1024), b""):
        sha.update(chunk)
    return sha.hexdigest()


def write_json(path, value):
    text = json.dumps(value, indent=2, sort_keys=True) + "\n"
    if SENSITIVE.search(text) or any(
        len(os.environ.get(key, "")) >= 16 and os.environ[key] in text
        for key in ("GITHUB_TOKEN", "MAPBOX_SDK_DOWNLOAD_TOKEN", "SENTRY_AUTH_TOKEN")
    ):
        raise ValueError("Refusing to publish an SBOM file containing a credential pattern.")
    path.write_text(text)


def capture(args, **kwargs):
    return subprocess.check_output(args, text=True, **kwargs).strip()


def purl(ecosystem, name, version, group=None):
    namespace = f"{quote(group, safe='')}/" if group else ""
    return f"pkg:{ecosystem}/{namespace}{quote(name, safe='')}@{quote(version, safe='')}"


def prop(name, value):
    return {"name": f"expensify:{name}", "value": str(value)}


class Inventory:
    def __init__(self):
        self.components = {}
        self.edges = {PRODUCT_REF: set()}

    def add(self, ref, name, version=None, package_url=None, **fields):
        component = {"type": "library", "bom-ref": ref, "name": name, **fields}
        if version:
            component["version"] = version
        if package_url:
            component["purl"] = package_url
        self.components[ref] = component
        self.edges.setdefault(ref, set())
        return component

    def add_file(self, parent, name, sha):
        ref = f"{parent}:file:{name}:{sha}"
        self.add(ref, name, type="file", hashes=[{"alg": "SHA-256", "content": sha}])
        self.edges[parent].add(ref)


def run_cdxgen(tools, target, path, scratch, *, gradle_options=None):
    output = scratch / f"{target}.json"
    args = [tools / "cdxgen", "-t", target, "--spec-version", SPEC, "--no-recurse", "--no-validate",
            "--no-include-formulation", "--no-progress", "--no-babel", "-o", output, path]
    env = {**os.environ, "FETCH_LICENSE": "false", "SEARCH_MAVEN_ORG": "false",
           "CDXGEN_FETCH_PKG_METADATA": "false", "COCOA_FULL_SCAN": "false",
           "COCOA_RESOLVE_FROM_NODE": "false", "COCOA_MERGE_SUBSPECS": "true"}
    if gradle_options is None:
        args.append("--no-install-deps")
        # The lock-only scans do not need any build credentials or package metadata lookups.
        env.pop("GITHUB_TOKEN", None)
    else:
        env.update(gradle_options)
        args.append("--install-deps")
    # The raw diagnostic may contain private repository URLs or Gradle properties.
    try:
        result = subprocess.run(args, env=env, cwd=scratch, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=600, check=False)
    except subprocess.TimeoutExpired:
        if target == "gradle":
            return {"failure": "cdxgen Gradle comparison timed out after 600 seconds."}
        raise ValueError(f"cdxgen timed out scanning {target}.") from None
    if result.returncode or not output.is_file():
        if target == "gradle":
            return {"failure": f"cdxgen did not write a usable Gradle SBOM (exit {result.returncode})."}
        raise ValueError(f"cdxgen failed to scan the {target} inventory (exit {result.returncode}).")
    return read_json(output)


def compare(expected, candidate, ecosystem):
    found = {}
    for component in (candidate or {}).get("components", []):
        package_url = component.get("purl", "")
        if package_url.startswith(f"pkg:{ecosystem}/"):
            identity = package_url.split("?", 1)[0].split("#", 1)[0]
            found[identity] = component
    report = {
        "status": "compared" if not candidate.get("failure") else "cdxgen unavailable",
        "presentInCdxgen": sorted(expected & found.keys()),
        "missingFromCdxgen": sorted(expected - found.keys()),
        "onlyInCdxgen": sorted(found.keys() - expected),
    }
    if candidate.get("failure"):
        report["reason"] = candidate["failure"]
    return found, report


def use_licenses(component, source):
    licenses = []
    for entry in source.get("licenses", []):
        license_id = entry.get("license", {}).get("id", "")
        if re.fullmatch(r"[a-zA-Z0-9.+-]+", license_id):
            licenses.append({"license": {"id": license_id}})
    if licenses:
        component["licenses"] = licenses


def read_patches():
    patches = {}
    # applyPatches.ts stages the two patch directories by basename and patches App/node_modules.
    for repository in (ROOT, MOBILE):
        for patch in (repository / "patches").rglob("*.patch"):
            patches[patch.name] = prop("npm:patch", f"{patch.relative_to(ROOT)}#sha256:{digest(patch)}")
    return patches


def find_installed_package(directory, name):
    while directory.is_relative_to(ROOT):
        path = directory / "node_modules" / name
        if (path / "package.json").is_file():
            return path
        directory = directory.parent
    return None


def collect_npm(inventory, repository, tools, work, patches):
    root_manifest = read_json(repository / "package.json")
    lock = read_json(repository / "package-lock.json")["packages"]
    project = "App" if repository == ROOT else "Mobile-Expensify"
    root_ref = f"npm-root:{project}"
    inventory.add(root_ref, root_manifest["name"], root_manifest.get("version"), type="application")
    inventory.edges[PRODUCT_REF].add(root_ref)
    expected = set()
    absent_optional = set()
    missing_from_lock = set()

    def visit(parent, directory, manifest):
        optional = set(manifest.get("optionalDependencies", {}))
        optional.update(name for name, meta in manifest.get("peerDependenciesMeta", {}).items() if meta.get("optional"))
        names = set(manifest.get("dependencies", {})) | set(manifest.get("peerDependencies", {})) | optional
        if parent == "npm-root:Mobile-Expensify":
            names -= {"patch-package", "terser"}
        for name in sorted(names):
            location = find_installed_package(directory, name)
            if location is None:
                if name in optional:
                    absent_optional.add(name)
                    continue
                raise ValueError(f"{project}: missing installed runtime dependency {name}.")
            package_dir = location.resolve()
            if not package_dir.is_relative_to(ROOT) or package_dir.relative_to(ROOT).parts[0] in ("server", "web"):
                raise ValueError(f"{project}: dependency resolves outside the mobile package roots.")
            relative = location.relative_to(ROOT)
            ref = f"npm:{relative.as_posix()}"
            inventory.edges[parent].add(ref)
            if ref in inventory.components:
                continue
            data = read_json(package_dir / "package.json")
            package_name, version = data["name"], data["version"]
            group, _, short_name = package_name.rpartition("/")
            url = purl("npm", short_name, version, group)
            component = inventory.add(ref, short_name, version, url, scope="optional")
            if group:
                component["group"] = group
            owner = MOBILE if location.is_relative_to(MOBILE) else ROOT
            owner_lock = lock if owner == repository else read_json(owner / "package-lock.json")["packages"]
            locked = owner_lock.get(str(location.relative_to(owner)), {})
            if locked.get("link"):
                locked = owner_lock.get(locked["resolved"], {})
                component.setdefault("properties", []).append(prop("npm:local-module", package_dir.relative_to(ROOT)))
            if locked.get("version") != version:
                missing_from_lock.add(url)
            else:
                resolved = locked.get("resolved", "")
                git_revision = resolved.rsplit("#", 1)[-1]
                if resolved.startswith("git+") and GIT_SHA.fullmatch(git_revision):
                    component.setdefault("properties", []).append(prop("npm:git-revision", git_revision))
                algorithm, _, checksum = locked.get("integrity", "").partition("-")
                if algorithm in ("sha256", "sha384", "sha512"):
                    component["hashes"] = [{"alg": algorithm.upper().replace("SHA", "SHA-"),
                                            "content": base64.b64decode(checksum, validate=True).hex()}]
            if location.parent == ROOT / "node_modules" or (group and location.parent == ROOT / "node_modules" / group):
                prefix = package_name.replace("/", "+") + "+" + version
                for patch_name, patch in patches.items():
                    if patch_name == prefix + ".patch" or patch_name.startswith(prefix + "+"):
                        component.setdefault("properties", []).append(patch)
            visit(ref, package_dir, data)

    visit(root_ref, repository, root_manifest)
    # Hoisted packages can be shared by the two application roots. Follow installed instances
    # rather than PURLs, since two copies of the same version can resolve different peers.
    visited = set()
    pending = list(inventory.edges[root_ref])
    while pending:
        ref = pending.pop()
        if ref not in visited:
            visited.add(ref)
            expected.add(inventory.components[ref]["purl"])
            pending.extend(inventory.edges[ref])
    if not expected:
        raise ValueError(f"{project}: empty installed npm inventory.")
    scan_dir = work / project
    scan_dir.mkdir()
    for filename in ("package.json", "package-lock.json"):
        shutil.copyfile(repository / filename, scan_dir / filename)
    found, comparison = compare(expected, run_cdxgen(tools, "js", scan_dir, scan_dir), "npm")
    for component in inventory.components.values():
        use_licenses(component, found.get(component.get("purl"), {}))
    return {**comparison, "missingOrDifferentInLock": sorted(missing_from_lock), "notInstalledOptionalPackages": sorted(absent_optional)}


def collect_android(inventory, artifact, tools, work):
    resolved = read_json(Path(os.environ["RUNNER_TEMP"]) / "mobile-sbom-gradle.json")
    if resolved["configuration"] != "releaseRuntimeClasspath":
        raise ValueError("Expected HybridApp's releaseRuntimeClasspath from bundleRelease.")
    root = resolved["root"]
    graph = {ref: node for ref, node in resolved["components"].items() if ref != root}
    mode = resolved["reactNativeMode"]
    requests = {request for node in graph.values() for request in node.get("reactNativeRequests", [])}
    if not {"com.facebook.react:react-android", "com.facebook.react:hermes-android"} <= requests:
        raise ValueError("Gradle did not resolve both React Native and Hermes for the release.")
    expected = set()
    native = []
    for ref, node in graph.items():
        name = node["name"]
        version = node.get("version")
        package_url = None
        properties = []
        if node["kind"] == "maven":
            package_url = purl("maven", name, version, node["group"])
            expected.add(package_url)
        else:
            properties.extend([prop("gradle:build", node["buildPath"]), prop("gradle:project", node["projectPath"])])
        if node.get("reactNativeRequests"):
            properties.append(prop("gradle:requested", ", ".join(node["reactNativeRequests"])))
            native.append(package_url or ref)
        component = inventory.add(ref, name, version, package_url, properties=properties)
        if node["kind"] == "maven":
            component["group"] = node["group"]
    for ref, dependencies in resolved["edges"].items():
        inventory.edges[PRODUCT_REF if ref == root else ref].update(set(dependencies) - {root})
    for item in resolved["files"]:
        path = Path(item["path"])
        inventory.add_file(PRODUCT_REF if item["component"] == root else item["component"], path.name, digest(path))
    with ZipFile(artifact) as aab:
        shared_libraries = [name for name in aab.namelist() if re.fullmatch(r"[^/]+/lib/[^/]+/[^/]+\.so", name)]
        for name in shared_libraries:
            with aab.open(name) as binary:
                inventory.add_file(PRODUCT_REF, name, hash_stream(binary))
    if not expected or not shared_libraries:
        raise ValueError("Missing Android Maven dependencies or packaged native libraries.")

    # Compare cdxgen's Gradle integration with the graph from the actual build. Use cached artifacts
    # and only the release configuration. The second resolution is diagnostic, never the authority.
    candidate = run_cdxgen(tools, "gradle", MOBILE / "Android", work, gradle_options={
        "IS_HYBRID_APP": "true",
        "GRADLE_ARGS": "--offline",
        "GRADLE_ARGS_DEPENDENCIES": "--configuration releaseRuntimeClasspath",
        "GRADLE_SKIP_MODULE_DEPENDENCIES": ",".join(resolved["skippedProjects"]),
        "GRADLE_RESOLVE_FROM_NODE": "false",
    })
    found, comparison = compare(expected, candidate, "maven")
    for component in inventory.components.values():
        use_licenses(component, found.get(component.get("purl"), {}))
    return {**comparison, "configuration": resolved["configuration"], "reactNativeMode": mode,
            "reactNativeAndHermes": sorted(native), "packagedSharedLibraries": sorted(shared_libraries)}


def read_pod_lock(path):
    return json.loads(capture(["ruby", "-rpsych", "-rjson", "-e",
                               "puts JSON.generate(Psych.safe_load_file(ARGV.fetch(0), permitted_classes: [Symbol], aliases: true))",
                               path], stderr=subprocess.DEVNULL))


def collect_ios(inventory, tools, work):
    ios = MOBILE / "iOS"
    lock_path = ios / "Podfile.lock"
    pods_dir = ios / "Pods"
    if digest(lock_path) != digest(pods_dir / "Manifest.lock"):
        raise ValueError("HybridApp Podfile.lock does not match the installed CocoaPods Manifest.lock.")
    lock = read_pod_lock(lock_path)
    versions = {}
    dependencies = {}
    for row in lock["PODS"]:
        spec, requires = next(iter(row.items())) if isinstance(row, dict) else (row, [])
        name, version = re.fullmatch(r"(\S+) \(([^()]+)\)", spec).groups()
        # Group subspecs under their actual shipped pod, retaining their edges.
        pod = name.split("/")[0]
        if versions.setdefault(pod, version) != version:
            raise ValueError(f"Multiple versions of pod {pod} in the installed lock.")
        dependencies.setdefault(pod, set()).update(item.split()[0].split("/")[0] for item in requires)
    expected = set()
    for pod, version in versions.items():
        ref = f"pod:{pod}"
        url = purl("cocoapods", pod, version)
        expected.add(url)
        component = inventory.add(ref, pod, version, url)
        checkout = lock.get("CHECKOUT OPTIONS", {}).get(pod, {})
        revision, tag = checkout.get("commit", ""), checkout.get("tag", "")
        if re.fullmatch(r"[0-9a-f]{7,40}", revision):
            component["properties"] = [prop("pod:git-revision", revision)]
        elif re.fullmatch(r"[a-zA-Z0-9._+-]+", tag):
            component["properties"] = [prop("pod:git-tag", tag)]
        inventory.edges[ref].update(f"pod:{name}" for name in dependencies[pod] - {pod})
    inventory.edges[PRODUCT_REF].update(f"pod:{entry.split()[0].split('/')[0]}" for entry in lock["DEPENDENCIES"])

    if not {"React-Core", "hermes-engine", "Expo", "AirshipServiceExtension", "FullStory", "group-ib-fp"} <= versions.keys():
        raise ValueError("Expected React Native, Hermes, Expo, extension and proprietary pods in the installed lock.")
    mode = "prebuilt" if "React-Core-prebuilt" in versions else "source"
    if mode == "prebuilt":
        # CocoaPods installs Debug Core first; the Xcode build phase switches to Release.
        # The stamp records the resolved patched version even when the Pods sandbox was restored.
        artifacts = pods_dir / "ReactNativeCore-artifacts"
        stamp = (artifacts / ".artifacts-version").read_text().strip()
        if not re.fullmatch(r"[a-zA-Z0-9._+-]+", stamp):
            raise ValueError("Invalid installed React Native Core artifact version.")
        release_artifact, = list(artifacts.glob("*core*release.tar.gz"))
        inventory.add_file("pod:React-Core-prebuilt", release_artifact.name, digest(release_artifact))
        inventory.components["pod:React-Core-prebuilt"].setdefault("properties", []).append(prop("pod:patched-artifact", stamp))

    frameworks = collect_xcframeworks(inventory, pods_dir, lock.get("EXTERNAL SOURCES", {}))
    swift = collect_swift(inventory, ios)
    scan_dir = work / "pods"
    scan_dir.mkdir()
    # Do not give cdxgen any remote source URL or runner path when comparing identities.
    (scan_dir / "Podfile").touch()
    write_json(scan_dir / "Podfile.lock", {
        "PODS": lock["PODS"], "DEPENDENCIES": [entry.split()[0] for entry in lock["DEPENDENCIES"]],
        "COCOAPODS": lock["COCOAPODS"],
    })
    found, comparison = compare(expected, run_cdxgen(tools, "cocoa", scan_dir, scan_dir), "cocoapods")
    for component in inventory.components.values():
        use_licenses(component, found.get(component.get("purl"), {}))
    return {**comparison, "reactNativeMode": mode, "xcframeworks": sorted(frameworks), "swiftPackages": sorted(swift)}


def collect_xcframeworks(inventory, pods_dir, sources):
    frameworks = set()
    for ref, component in list(inventory.components.items()):
        if not ref.startswith("pod:"):
            continue
        pod = component["name"]
        source = sources.get(pod, {}).get("path")
        location = (pods_dir.parent / source).resolve() if source else pods_dir / pod
        if not location.is_relative_to(ROOT):
            raise ValueError("A CocoaPods local dependency is outside the checkout.")
        for framework in location.rglob("*.xcframework"):
            manifest = plistlib.loads((framework / "Info.plist").read_bytes())
            for library in manifest["AvailableLibraries"]:
                if library["SupportedPlatform"] != "ios" or "SupportedPlatformVariant" in library:
                    continue
                binary = framework / library["LibraryIdentifier"] / library["LibraryPath"]
                if binary.suffix == ".framework":
                    binary = binary / binary.stem
                name = f"{framework.name}/{library['LibraryIdentifier']}/{binary.name}"
                inventory.add_file(ref, name, digest(binary))
                frameworks.add(f"{pod}:{name}")
    return frameworks


def collect_swift(inventory, ios):
    packages = {}
    for lock in ios.glob("*.xcode*/**/Package.resolved"):
        data = read_json(lock)
        for pin in (data.get("object") or data)["pins"]:
            name = pin.get("identity") or pin["package"]
            state = pin["state"]
            version = state.get("version") or state["revision"]
            packages[(name, version)] = state.get("revision")
    if not packages and any("XCRemoteSwiftPackageReference" in path.read_text() for path in ios.glob("*.xcodeproj/project.pbxproj")):
        raise ValueError("Xcode references Swift packages without a resolved inventory.")
    for (name, version), revision in packages.items():
        ref = f"swift:{name}:{version}"
        properties = [prop("swift:revision", revision)] if revision and GIT_SHA.fullmatch(revision) else []
        inventory.add(ref, name, version, properties=properties)
        inventory.edges[PRODUCT_REF].add(ref)
    return [f"{name}@{version}" for name, version in packages]


def read_product(platform, artifact):
    if not artifact.is_file():
        raise ValueError("No local application artifact. SBOM attestation requires a fresh build.")
    rock_artifact = Path(os.environ["ARTIFACT_PATH"])
    if not rock_artifact.is_file() or (rock_artifact.resolve() != artifact and digest(rock_artifact) != digest(artifact)):
        raise ValueError("The attestation subject does not match the binary selected by Rock.")
    if platform == "android" and artifact.suffix == ".aab":
        args = ["java", "-jar", ROOT / "bundletool.jar", "dump", "manifest", f"--bundle={artifact}"]
        version = capture(args + ["--xpath=/manifest/@android:versionName"])
        build_number = capture(args + ["--xpath=/manifest/@android:versionCode"])
        application_id = capture(args + ["--xpath=/manifest/@package"])
        expected_id = "org.me.mobiexpensifyg"
        source = (MOBILE / "Android/AndroidManifest.xml").read_text()
        expected_version = re.search(r'android:versionName="([^"]+)"', source)[1]
        expected_build = str(int(re.search(r'android:versionCode="(\d+)"', source)[1]))
    elif platform == "ios" and artifact.suffix == ".ipa":
        if not list((ROOT / ".rock/cache/ios/archive").glob("*.xcarchive")):
            raise ValueError("No local Xcode archive. Attestation of cached builds is unavailable.")
        with ZipFile(artifact) as archive:
            main_plist, = [name for name in archive.namelist() if re.fullmatch(r"Payload/[^/]+\.app/Info.plist", name)]
            plist = plistlib.loads(archive.read(main_plist))
        version, build_number = plist["CFBundleShortVersionString"], plist["CFBundleVersion"]
        application_id = plist["CFBundleIdentifier"]
        expected_id = "com.expensify.expensifylite"
        source = plistlib.loads((MOBILE / "iOS/Expensify/Expensify-Info.plist").read_bytes())
        expected_version, expected_build = source["CFBundleShortVersionString"], source["CFBundleVersion"]
    else:
        raise ValueError("Expected a release AAB or a release IPA.")
    if (application_id, version, build_number) != (expected_id, expected_version, expected_build):
        raise ValueError(f"The application artifact does not match the checked-out {platform} release identity and version.")
    return {"name": "Expensify", "version": version, "buildNumber": build_number, "platform": platform,
            "variant": "Release", "application": "HybridApp", "applicationId": application_id}


def main(platform, artifact, tools, work, output):
    started = time.monotonic()
    product = read_product(platform, artifact)
    app_sha = capture(["git", "rev-parse", "HEAD"], cwd=ROOT)
    mobile_sha = capture(["git", "rev-parse", "HEAD"], cwd=MOBILE)
    if (app_sha != os.environ["GITHUB_SHA"] or
            mobile_sha != capture(["git", "rev-parse", "HEAD:Mobile-Expensify"], cwd=ROOT)):
        raise ValueError("Build sources do not match the workflow commit and pinned HybridApp submodule.")

    sources = {"app": {"repository": "https://github.com/Expensify/App", "commit": app_sha},
               "mobileExpensify": {"repository": "https://github.com/Expensify/Mobile-Expensify", "commit": mobile_sha}}
    workflow = {"ref": os.environ["GITHUB_WORKFLOW_REF"], "runId": os.environ["GITHUB_RUN_ID"],
                "runAttempt": os.environ["GITHUB_RUN_ATTEMPT"],
                "builder": f".github/workflows/{'buildAndroid' if platform == 'android' else 'buildIOS'}.yml"}
    cdxgen_version = capture([tools / "cdxgen", "--version"], env={**os.environ, "NO_COLOR": "1"})
    cdxgen_version = re.search(r"CycloneDX Generator (\d+\.\d+\.\d+)", cdxgen_version)[1]
    inventory = Inventory()
    patches = read_patches()
    coverage = {"npm": {name: collect_npm(inventory, path, tools, work, patches)
                        for name, path in (("app", ROOT), ("mobileExpensify", MOBILE))}}
    if platform == "android":
        coverage["gradle"] = collect_android(inventory, artifact, tools, work)
    else:
        coverage["cocoapods"] = collect_ios(inventory, tools, work)
    if any(not deps <= inventory.edges.keys() for deps in inventory.edges.values()):
        raise ValueError("SBOM has a dependency reference without a component.")
    if not {"react-native", "expo", "react-native-hybrid-app"} <= {component["name"] for component in inventory.components.values()}:
        raise ValueError("Expected React Native, Expo and the HybridApp module in the npm inventory.")

    bom = {
        "bomFormat": "CycloneDX", "specVersion": SPEC, "version": 1, "serialNumber": f"urn:uuid:{uuid.uuid4()}",
        "metadata": {
            "timestamp": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "component": {"type": "application", "bom-ref": PRODUCT_REF, "name": product["name"], "version": product["version"],
                          "externalReferences": [{"type": "vcs", "url": source["repository"] + "/commit/" + source["commit"]} for source in sources.values()]},
            "tools": {"components": [{"type": "application", "name": "cdxgen", "version": cdxgen_version}]},
            "properties": [prop(key, value) for key, value in (product | workflow).items() if key not in ("name", "version")],
        },
        "components": [inventory.components[ref] for ref in sorted(inventory.components)],
        "dependencies": [{"ref": ref, "dependsOn": sorted(deps)} for ref, deps in sorted(inventory.edges.items())],
        "compositions": [{"aggregate": "incomplete", "assemblies": [PRODUCT_REF]}],
    }
    output.mkdir()
    sbom = output / f"sbom.{platform}.cdx.json"
    write_json(sbom, bom)
    subprocess.run([tools / "cyclonedx", "validate", "--input-file", sbom, "--input-version", "v1_6", "--fail-on-errors"], check=True)
    coverage["scope"] = "See scripts/mobile-sbom/README.md for inventory boundaries and exclusions."
    coverage["generationSeconds"] = round(time.monotonic() - started, 1)
    write_json(output / "coverage-report.json", coverage)
    write_json(output / "release-manifest.json", {
        "product": product, "sources": sources, "workflow": workflow,
        "artifact": {"name": artifact.name, "sha256": digest(artifact)},
        "sbom": {"name": sbom.name, "sha256": digest(sbom)},
    })
    print(f"{platform} SBOM generated and validated in {coverage['generationSeconds']} seconds.")


if __name__ == "__main__":
    try:
        main(sys.argv[1], *(Path(arg).resolve() for arg in sys.argv[2:]))
    except (KeyError, OSError, ValueError, subprocess.SubprocessError) as error:
        # Do not echo unexpected errors from parsers or subprocesses, which can include raw input.
        if type(error) is ValueError and len(error.args) == 1 and not SENSITIVE.search(str(error)):
            sys.exit(f"Mobile SBOM POC: {error}")
        sys.exit(f"Mobile SBOM POC: {type(error).__name__} while collecting or validating the inventory.")
