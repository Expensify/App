#!/bin/bash
# cspell:words cdxgen cyclonedx

# Verify the prebuilt binaries against the digests in the upstream GitHub release metadata.
set -euo pipefail

readonly cdxgen_version=v13.9.0
readonly cli_version=v0.33.1
destination="$1"
mkdir -p "$destination"

case "$(uname -s)-$(uname -m)" in
  Linux-x86_64)
    cdxgen='cdxgen-linux-amd64-slim'
    cdxgen_sha=a4e24b689e7ab66b99297e14ca373c85751d581807005db5ba5bc0e92b4d968f
    cli=cyclonedx-linux-x64
    cli_sha=bfc8b2538da86fe239bc53658bbb63c1c8c510a293c1e6891aa5bea5d3c58746
    ;;
  Darwin-arm64)
    cdxgen='cdxgen-darwin-arm64-slim'
    cdxgen_sha=7940524931bffee496cda224334c646aa711268b4046622692abf1ce4fa641d6
    cli=cyclonedx-osx-arm64
    cli_sha=750c148780154833f6401f9067d08c5a4c31567b6ee3c26c062c3a95c62d741c
    ;;
  *)
    echo 'Unsupported runner for the mobile SBOM tools.' >&2
    exit 1
    ;;
esac

download() {
  local url="$1" digest="$2" name="$3"
  curl --fail --silent --show-error --location --retry 3 "$url" --output "$destination/$name"
  (
    cd "$destination"
    echo "$digest  $name" | shasum -a 256 -c -
  )
  chmod +x "$destination/$name"
}

download "https://github.com/CycloneDX/cdxgen/releases/download/$cdxgen_version/$cdxgen" "$cdxgen_sha" cdxgen
download "https://github.com/CycloneDX/cyclonedx-cli/releases/download/$cli_version/$cli" "$cli_sha" cyclonedx
