// swift-tools-version: 6.0

import PackageDescription

// HybridApp links OldDot's own ReactNativeHybridApp class, so the stub compiles to nothing in HybridApp to avoid a duplicate symbol.
let isHybridApp = Context.environment["IS_HYBRID_APP"] == "true"

let package = Package(
    name: "ReactNativeHybridApp",
    platforms: [.iOS(.v15)],
    products: [
        .library(name: "ReactNativeHybridApp", targets: ["ReactNativeHybridApp"]),
    ],
    // Paths are relative to the symlink React Native creates in the app's ios/build/generated/autolinking/libs.
    dependencies: [
        .package(name: "ReactNative", path: "../../../../xcframeworks"),
        .package(name: "React-GeneratedCode", path: "../../../ios"),
    ],
    targets: [
        .target(
            name: "ReactNativeHybridApp",
            dependencies: [
                .product(name: "ReactHeaders", package: "ReactNative"),
                .product(name: "ReactNativeHeaders", package: "ReactNative"),
                .product(name: "ReactNativeDependenciesHeaders", package: "ReactNative"),
                .product(name: "ReactAppHeaders", package: "React-GeneratedCode"),
            ],
            path: "ios",
            publicHeadersPath: ".",
            cSettings: [
                .define("DEBUG", .when(configuration: .debug)),
                .define("NDEBUG", .when(configuration: .release)),
            ] + (isHybridApp ? [.define("IS_HYBRID_APP")] : []),
            cxxSettings: [
                .define("DEBUG", .when(configuration: .debug)),
                .define("NDEBUG", .when(configuration: .release)),
            ] + (isHybridApp ? [.define("IS_HYBRID_APP")] : [])
        ),
    ],
    cxxLanguageStandard: .cxx20
)
