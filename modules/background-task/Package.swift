// swift-tools-version: 6.0

import PackageDescription

let package = Package(
    name: "expensify-react-native-background-task",
    platforms: [.iOS(.v15)],
    products: [
        .library(name: "expensify-react-native-background-task", targets: ["expensify-react-native-background-task"]),
    ],
    // Paths are relative to the symlink React Native creates in the app's ios/build/generated/autolinking/libs.
    dependencies: [
        .package(name: "ReactNative", path: "../../../../xcframeworks"),
        .package(name: "React-GeneratedCode", path: "../../../ios"),
    ],
    targets: [
        .target(
            name: "expensify-react-native-background-task",
            dependencies: [
                .product(name: "ReactHeaders", package: "ReactNative"),
                .product(name: "ReactNativeHeaders", package: "ReactNative"),
                .product(name: "ReactNativeDependenciesHeaders", package: "ReactNative"),
                .product(name: "ReactAppHeaders", package: "React-GeneratedCode"),
            ],
            path: "ios",
            publicHeadersPath: ".",
            // A CocoaPods build of this library gets the same defines.
            // Without RCT_NEW_ARCH_ENABLED the library compiles its old architecture code paths.
            cSettings: [
                .define("RCT_NEW_ARCH_ENABLED", to: "1"),
                .define("DEBUG", .when(configuration: .debug)),
                .define("NDEBUG", .when(configuration: .release)),
            ],
            cxxSettings: [
                .define("RCT_NEW_ARCH_ENABLED", to: "1"),
                .define("DEBUG", .when(configuration: .debug)),
                .define("NDEBUG", .when(configuration: .release)),
            ]
        ),
    ],
    cxxLanguageStandard: .cxx20
)
