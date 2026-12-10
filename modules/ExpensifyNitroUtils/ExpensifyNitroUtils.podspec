require "json"

package = JSON.parse(File.read(File.join(__dir__, "package.json")))

Pod::Spec.new do |s|
  s.name         = "ExpensifyNitroUtils"
  s.version      = package["version"]
  s.summary      = package["description"]
  s.homepage     = package["homepage"]
  s.license      = package["license"]
  s.authors      = package["author"]

  s.platforms    = { :ios => min_ios_version_supported }
  s.source       = { :git => "https://github.com/mrousavy/nitro.git", :tag => "#{s.version}" }

  s.source_files = [
    # Implementation (Swift)
    "ios/**/*.{swift}",
    # Autolinking/Registration (Objective-C++)
    "ios/**/*.{m,mm}",
    # Implementation (C++ objects)
    "cpp/**/*.{hpp,cpp}",
  ]

  s.frameworks = "Vision"

  # The receipt warp takes and returns nitro-image Images.
  s.dependency "NitroImage"

  s.pod_target_xcconfig = {
    "HEADER_SEARCH_PATHS" => [
      "${PODS_ROOT}/RCT-Folly",
    ],
    "GCC_PREPROCESSOR_DEFINITIONS" => "$(inherited) FOLLY_NO_CONFIG FOLLY_CFG_NO_COROUTINES",
    # The receipt clean-up runs per-pixel Swift loops that are about 70x slower without optimization, which makes debug
    # builds run past the scan's time limit and skip the step.
    "SWIFT_OPTIMIZATION_LEVEL" => "-O",
  }

  load 'nitrogen/generated/ios/ExpensifyNitroUtils+autolinking.rb'
  add_nitrogen_files(s)

  install_modules_dependencies(s)
end
