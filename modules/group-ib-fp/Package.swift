// swift-tools-version: 6.0

// Swift Package Manager manifest, used by React Native's SwiftPM autolinking
// (React Native 0.88 and newer). CocoaPods builds use the podspec instead.
//
// SwiftPM cannot compile Swift and Objective-C in one target, so ios/ builds
// as two:
//
//   group_ib_fp       (Swift)        ModuleFhpIos and FPEventEmitter, which call the Group-IB SDK
//   group_ib_fp_objc  (Objective-C)  ModuleFhpIos.m, which exports ModuleFhpIos to React Native
//
// The Swift target keeps the module name CocoaPods gives the pod.
//
// The Objective-C target refers to the Swift class by its symbol, so
// `ModuleFhpIos` in ios/ModuleFhpIos.swift has to be public: a Release build
// keeps the symbol of an internal class local, and the app then fails to link.
//
// The three frameworks in ios/Frameworks are the podspec's vendored_frameworks.
// They need iOS 15.6.

import PackageDescription

let reactHeaders: [Target.Dependency] = [
    .product(name: "ReactHeaders", package: "ReactNative"),
    .product(name: "ReactNativeHeaders", package: "ReactNative"),
    .product(name: "ReactNativeDependenciesHeaders", package: "ReactNative"),
    .product(name: "ReactAppHeaders", package: "React-GeneratedCode"),
]

let frameworks: [Target.Dependency] = [
    "GIBMobileSdk",
    "FPAppsCapability",
    "FPCallCapability",
]

// Both source targets are rooted at the package folder. Without this, SwiftPM
// collects the PrivacyInfo.xcprivacy of every framework slice as a resource of
// each of them and rejects the package ("multiple resources named ...").
let frameworksFolder = ["ios/Frameworks"]

let package = Package(
    name: "group-ib-fp",
    platforms: [.iOS("15.6")],
    products: [
        .library(name: "group-ib-fp", targets: ["group_ib_fp", "group_ib_fp_objc"]),
    ],
    dependencies: [
        .package(name: "ReactNative", path: "../../../../xcframeworks"),
        .package(name: "React-GeneratedCode", path: "../../../ios"),
    ],
    targets: [
        .binaryTarget(name: "GIBMobileSdk", path: "ios/Frameworks/GIBMobileSdk.xcframework"),
        .binaryTarget(name: "FPAppsCapability", path: "ios/Frameworks/FPAppsCapability.xcframework"),
        .binaryTarget(name: "FPCallCapability", path: "ios/Frameworks/FPCallCapability.xcframework"),
        .target(
            name: "group_ib_fp",
            dependencies: frameworks + reactHeaders,
            path: ".",
            exclude: frameworksFolder,
            sources: [
                "ios/ModuleFhpIos.swift",
                "ios/FPEventEmitter.swift",
            ]
        ),
        .target(
            name: "group_ib_fp_objc",
            dependencies: ["group_ib_fp"] + reactHeaders,
            path: ".",
            exclude: frameworksFolder,
            sources: [
                "ios/ModuleFhpIos.m",
            ],
            publicHeadersPath: "spm-headers/public",
            cSettings: [
                .define("DEBUG", .when(configuration: .debug)),
                .define("NDEBUG", .when(configuration: .release)),
            ]
        ),
    ],
    swiftLanguageModes: [.v5]
)
