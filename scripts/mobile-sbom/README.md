<!-- cspell:words cdxgen cyclonedx xcframeworks subspecs autolinking jsonl in-toto Sigstore slurpfile -->
# HybridApp SBOM proof of concept

## Run and verify

Run **Test HybridApp SBOMs** (`.github/workflows/testMobileSbom.yml`) with `generate-sbom` enabled. Select both platforms or run one at a time. Use a **private Expensify CI repository on GitHub Enterprise Cloud** containing the reviewed App commit and workflows. The jobs need access to the existing Blacksmith runners, scoped CI secrets and variables, the private Mobile-Expensify submodule, and the App React Native packages. The existing `OS_BOTIFY_TOKEN` must be able to read those packages. Configure repository and runner access through the existing internal CI setup. The POC checks the repository's visibility before checking out the submodule.

This runs the existing reusable **Release** builds against the dispatch commit and pinned submodule. It uses real signing and export, without invoking `deploy.yml`, uploading to either store, or bumping versions. The switch defaults to off. Public `Expensify/App` cannot run the full POC: its GitHub attestations use the public Sigstore transparency log, and the CycloneDX document is the attestation predicate. Private repositories use GitHub's private Sigstore instance without the public log. POC build caching uses the private repository's GitHub Actions artifacts instead of the public-read Rock S3 bucket. Do not copy the resulting inventories or signed bundles into a public artifact store.

Download `sbom-poc-android-sbom` and `sbom-poc-ios-sbom`. Each contains its platform's `sbom.<platform>.cdx.json`, `release-manifest.json`, `coverage-report.json` and `attestations/` (bundle plus trusted roots on successful signing). Download the **AAB** from `sbom-poc-androidBuild-artifact` or the **IPA** from `sbom-poc-iosBuild-artifact`. The derived universal APK is not the Android subject.

```bash
repo=Expensify/PRIVATE-CI-REPOSITORY
run=123456789
gh run download "$run" --repo "$repo" --pattern 'sbom-poc-*' --dir ./sbom-run
cd sbom-run

platform=android                                   # for iOS: platform=ios
signer=buildAndroid.yml                            # for iOS: signer=buildIOS.yml
evidence="sbom-poc-$platform-sbom"
artifact_name=$(jq -r .artifact.name "$evidence/release-manifest.json")
artifact="sbom-poc-${platform}Build-artifact/$artifact_name"
sha=REPLACE_WITH_APP_SHA_FROM_TRUSTED_BUILD_RECORDS
gh attestation trusted-root > trusted-root.jsonl

gh attestation verify "$artifact" --repo "$repo" \
  --signer-workflow "$repo/.github/workflows/$signer" \
  --source-digest "$sha" --no-public-good \
  --predicate-type https://cyclonedx.org/bom \
  --bundle "$evidence/attestations/bundle.json" \
  --custom-trusted-root trusted-root.jsonl \
  --format json |
  jq -e --slurpfile localSbom "$evidence/sbom.$platform.cdx.json" \
    'any(.[]; .verificationResult.statement.predicate == $localSbom[0])'
```

Use the expected repository, build workflow and commit from trusted release records when verifying independently. Compare file SHA-256 values with the release manifest as well. For offline use, authenticate the archived roots against independently trusted material. `actions/attest` v4.2.2 uses OIDC (`id-token: write`) and persists the CycloneDX in-toto attestation with `attestations: write`. OCI storage records are disabled, so `artifact-metadata: write` is unnecessary. Verification covers the exact submitted artifact; Apple or Google may transform or re-sign it before distribution.

## Build inputs and coverage

| Inventory | Source and checks |
| --- | --- |
| Sources | Mobile production in `deploy.yml` builds `DEPLOY_SHA` when a native build is needed, with the Mobile-Expensify gitlink of that commit. Otherwise it promotes previously built release assets. The POC uses the dispatch SHA and that gitlink. The release manifest records both actual SHAs, actual application version and build number, workflow/run, and artifact and SBOM digests. |
| npm | The HybridApp setup installs the App root with `npm ci`, and App post-install installs Mobile-Expensify with `npm i` and runs `applyPatches.ts` for both patch directories against App's tree. Walk the installed trees from each product root and compare package identities with cdxgen's read-only lockfile scans. Retain npm integrity hashes for matching upstream archives, Git revisions, and patch paths/digests rather than changing upstream versions. First-party `modules/` links are retained; the Victory renderer, Cloudflare Worker, and development-only roots are excluded. Mobile-Expensify's `patch-package` and `terser` roots are excluded as build tools. This is a conservative runtime inventory, including peers, optional packages present on the runner, and dependencies that bundling may omit. |
| Android | The production HybridApp project is `Mobile-Expensify/Android`, root project `:`, task `:bundleRelease`, configuration `releaseRuntimeClasspath`. Adhoc uses `assembleAdhoc`, `adhocRuntimeClasspath` and a reduced ABI list. Standalone uses `App/android` and its own flavors. The POC runs cdxgen's Gradle integration offline against the HybridApp release configuration, then compares Maven PURLs with the independent graph exported inside `bundleRelease`. The final graph uses Gradle's selected versions, including Firebase BOM constraints, forced versions, autolinked projects, private Maven SDKs and substitutions. It records file hashes for resolved Maven binaries and local AARs, plus shared libraries observed inside the AAB. React Native and Hermes identify the selected Maven coordinates or included source projects together with the original requested coordinates. |
| iOS | Production runs Rock from the App checkout with the HybridApp `Mobile-Expensify/iOS` workspace, scheme `Expensify`, configuration `Release`, and App Store export. Adhoc selects `Expensify AdHoc`/`AdHoc` and exports for provisioned devices; the remote PR jobs can also build standalone or simulator variants. The inventory compares cdxgen CocoaPods output against the effective `Podfile.lock`, after matching it to `Pods/Manifest.lock`. This includes static pods, React Native/Expo, proprietary SDKs and the notification extension's pods. Prebuilt React Core records the installed patched artifact stamp and release archive hash. Device XCFramework slices found in the installed pod sources are hashed. Swift package pins are read when present; the reviewed HybridApp revision declares no SPM dependencies. |

`coverage-report.json` lists PURLs present in cdxgen, missing from cdxgen and seen only by cdxgen. Missing entries in the cdxgen column are covered by the authoritative installed/resolved inventories; cdxgen-only entries are excluded from the final inventory. The Gradle report also identifies the selected React Native and Hermes components and packaged shared libraries. The POC fails if the exact native inventory is unavailable, if there is no usable Gradle comparison, or if validation, signing or verification fails. Raw tool output, paths to runner files, credentials and repository download URLs are not copied into the SBOM or coverage report. Registry enrichment is disabled.

**Recommendation:** keep cdxgen for ecosystem comparison and metadata, with the narrow Gradle exporter and installed CocoaPods metadata as supplements. cdxgen's Gradle report cannot by itself account for file dependencies or prove it matches the packaging invocation. The supplement uses the existing Gradle resolution; adding a separate plugin would still need equivalent runtime configuration and artifact association.

**Known limits:** This documents candidate runtime dependencies, not exact code left after JavaScript tree shaking, R8 or native linking. It does not map every bundled library to its upstream provider, enumerate dependencies embedded inside proprietary prebuilt binaries, identify every vendored OldDot JavaScript file, or inventory platform SDKs or development toolchains. CocoaPods subspecs are grouped under their parent pod; the lockfile is not a per-extension link map. SPM pins do not establish package-to-package edges. The POC uses the production-equivalent Release configuration only.

## Validation and rollout

Local checks on macOS used the installed npm trees and real pinned cdxgen: all 1,193 App runtime identities and all 90 OldDot runtime identities matched, with no installed/lock version discrepancies. cdxgen also returned 1,670 App and 686 OldDot identities outside the installed runtime walk. The two npm comparisons took about 2.5 seconds locally. Using the HybridApp lockfile with a simulated Pods sandbox, all 242 pod identities matched cdxgen; three checked-in device XCFramework slices were identified. That comparison took about 0.7 seconds. A synthetic Gradle 9.4.1 release with React Native substitution, Hermes and local AARs matched both Maven identities, preserved the local files and passed CycloneDX schema validation. These are local component checks, not results from signed mobile release builds.

The private CI run is still required to produce signed AAB/IPA examples, check the production Gradle and installed Pods comparisons, verify both Sigstore bundles and measure workflow overhead. `generationSeconds` measures collection and schema validation. `sbomAndVerificationSeconds` includes tool download, signing and verification. Use the Android Gradle profile for the export task's cost and paired CI runs to measure total overhead; report the cost of a forced native cache miss separately.

For a first baseline the POC uses Rock's local build option and a run/attempt-specific fingerprint. A cache hit is unsupported; an absent local build or inventory cannot be attested. For cache support, publish a **private** native inventory sidecar with the cached native binary. Key it by platform, variant, native fingerprint and exact native artifact digest; include source revisions, dependency inputs and schema version. On a cache hit, fetch and verify the sidecar and cached binary, combine verified native evidence with the current JavaScript inventory, and attest the exact re-bundled and re-signed store upload. Treat missing or mismatched sidecars as cache misses for evidence purposes. Do not assume the native fingerprint alone captures all resolution inputs.

Start production rollout in private CI with shadow generation and explicit coverage review for both platforms. Verify digests again at the store upload or release-promotion boundary. Once the evidence is stable, archive the SBOM, signed bundle, trusted roots and release manifest in access-controlled Cloudflare R2 with retention of at least ten years or the applicable longer support period. Send the validated SBOM to a private OWASP Dependency-Track instance over authenticated CI, using stable project and release identifiers. Reuse the validation and publishing steps for other repositories after each has an inventory tied to its actual build. This POC does not provision either service.
