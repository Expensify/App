// Adapted from expo-app-intents (https://github.com/expo/expo/tree/main/packages/expo-app-intents).
// Copyright (c) 2015-present 650 Industries, Inc. (aka Expo). MIT License, see LICENSE-expo-app-intents.

import Foundation

public typealias AppIntentParams = [String: AppIntentValue]

/// A value an App Intent passes to NewDot. Invocations are stored while JavaScript is not running, so their params
/// have to be something that can be written to disk and sent to JavaScript as it is. Only the kinds of values the
/// intents pass are supported.
public enum AppIntentValue: Codable, Equatable, Sendable {
    case string(String)
    case double(Double)

    var foundationValue: Any {
        switch self {
        case .string(let value):
            return value
        case .double(let value):
            return value
        }
    }

    public init(from decoder: Decoder) throws {
        let container = try decoder.singleValueContainer()
        if let value = try? container.decode(Double.self) {
            self = .double(value)
        } else {
            self = .string(try container.decode(String.self))
        }
    }

    public func encode(to encoder: Encoder) throws {
        var container = encoder.singleValueContainer()
        switch self {
        case .string(let value):
            try container.encode(value)
        case .double(let value):
            try container.encode(value)
        }
    }
}
